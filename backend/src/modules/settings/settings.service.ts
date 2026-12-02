import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { UpdateCurrencyDto } from './dto/update-currency.dto';
import { UpdateLotterySettingsDto } from './dto/update-lottery-settings.dto';
import { GameFixedPayoutsDto } from './dto/update-game-payouts.dto';
import { Currency, Role } from '@prisma/client';

export const GAME_FIXED_PAYOUTS_KEY = 'GAME_FIXED_PAYOUTS';

export interface GameFixedPayouts {
  firstLotPayout?: number;
  secondLotPayout?: number;
  thirdLotPayout?: number;
  mariagePayout?: number;
  mariageGratuitPayout?: number;
  loto3Payout?: number;
  loto4Payout?: number;
  loto5Payout?: number;
}

export interface EffectiveGamePayouts {
  fixedPayouts: GameFixedPayouts | null;
  mariageGratuitPayout: number;
}

/**
 * Options de la remise à zéro globale. Toutes les propriétés sont optionnelles :
 * le service applique des valeurs par défaut sûres et cohérentes.
 */
export interface PlatformResetOptions {
  deleteVendors?: boolean;
  deleteDevices?: boolean;
  deleteSalesHistory?: boolean;
  deleteDraws?: boolean;
  deleteBlockedNumbers?: boolean;
  deleteCommissions?: boolean;
  deleteAuditLogs?: boolean;
  resetVendorBalances?: boolean;
  resetMinBetAmounts?: boolean;
}

export interface NormalizedPlatformResetOptions {
  deleteVendors: boolean;
  deleteDevices: boolean;
  deleteSalesHistory: boolean;
  deleteDraws: boolean;
  deleteBlockedNumbers: boolean;
  deleteCommissions: boolean;
  deleteAuditLogs: boolean;
  resetVendorBalances: boolean;
  resetMinBetAmounts: boolean;
}

const GAME_FIXED_PAYOUT_KEYS: Array<keyof GameFixedPayouts> = [
  'firstLotPayout',
  'secondLotPayout',
  'thirdLotPayout',
  'mariagePayout',
  'mariageGratuitPayout',
  'loto3Payout',
  'loto4Payout',
  'loto5Payout',
];

@Injectable()
export class SettingsService implements OnModuleInit {
  private readonly logger = new Logger(SettingsService.name);
  private virginCheckDone = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async onModuleInit() {
    await this.ensureVirginHandoverOnce();
  }

  /**
   * Garantit une remise à zéro unique de la base de données pour la livraison vierge à l'Admin.
   */
  private async ensureVirginHandoverOnce() {
    if (this.virginCheckDone) return;
    try {
      const flag = await this.prisma.systemSetting.findUnique({
        where: { key: 'VIRGIN_HANDOVER_RESET_V1' },
      });
      if (!flag) {
        this.logger.warn('🧹 Exécution de la remise à zéro initiale pour livraison Plateforme Vierge...');
        await this.resetPlatformData(undefined, true);
        await this.prisma.systemSetting.upsert({
          where: { key: 'VIRGIN_HANDOVER_RESET_V1' },
          update: { value: new Date().toISOString() },
          create: {
            key: 'VIRGIN_HANDOVER_RESET_V1',
            value: new Date().toISOString(),
            description: 'Indicateur de remise à zéro initiale pour livraison plateforme vierge',
          },
        });
      }
      this.virginCheckDone = true;
    } catch (e: any) {
      this.logger.error(`Erreur lors de la vérification Virgin Handover: ${e?.message}`);
    }
  }

  private parseJson(raw?: string | null): unknown {
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  /**
   * Ne conserve que des montants numériques finis et positifs. Un objet vide
   * est considéré comme non configuré afin de préserver les anciens calculs.
   */
  private normalizeGameFixedPayouts(raw: unknown): GameFixedPayouts | null {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

    const source = raw as Record<string, unknown>;
    const payouts: GameFixedPayouts = {};
    let hasValue = false;

    for (const key of GAME_FIXED_PAYOUT_KEYS) {
      const value = source[key];
      if (value === undefined || value === null || value === '') continue;

      const numeric = Number(value);
      if (Number.isFinite(numeric) && numeric >= 0) {
        payouts[key] = numeric;
        hasValue = true;
      }
    }

    return hasValue ? payouts : null;
  }

  private hasGamePayoutFields(dto: GameFixedPayoutsDto): boolean {
    return GAME_FIXED_PAYOUT_KEYS.some((key) => dto[key] !== undefined);
  }

  /**
   * Lecture ciblée et sans effet de bord, destinée au moteur de gains.
   * N'appelle volontairement pas ensureVirginHandoverOnce() : publier un tirage
   * ne doit jamais déclencher une opération de maintenance de la base.
   */
  async getEffectiveGamePayouts(): Promise<EffectiveGamePayouts> {
    const settings = await this.prisma.systemSetting.findMany({
      where: { key: { in: [GAME_FIXED_PAYOUTS_KEY, 'MARIAGE_GRATUIT_PAYOUT'] } },
    });
    const map = new Map(settings.map((s) => [s.key, s.value]));
    const fixedPayouts = this.normalizeGameFixedPayouts(
      this.parseJson(map.get(GAME_FIXED_PAYOUTS_KEY)),
    );
    const legacyGratis = Number(map.get('MARIAGE_GRATUIT_PAYOUT') || '1500');

    return {
      fixedPayouts,
      mariageGratuitPayout:
        fixedPayouts?.mariageGratuitPayout ??
        (Number.isFinite(legacyGratis) ? legacyGratis : 1500),
    };
  }

  /**
   * Enregistre uniquement les champs fournis par l'admin. Les autres montants
   * déjà configurés sont conservés (mise à jour partielle sans écrasement).
   */
  private async persistGameFixedPayouts(dto: GameFixedPayoutsDto, userId: string) {
    const existingSetting = await this.prisma.systemSetting.findUnique({
      where: { key: GAME_FIXED_PAYOUTS_KEY },
    });
    const existing =
      this.normalizeGameFixedPayouts(this.parseJson(existingSetting?.value)) || {};
    const merged: GameFixedPayouts = { ...existing };
    let hasChange = false;

    for (const key of GAME_FIXED_PAYOUT_KEYS) {
      const value = dto[key];
      if (value === undefined) continue;
      merged[key] = Number(value);
      hasChange = true;
    }

    if (!hasChange) return;

    await this.prisma.systemSetting.upsert({
      where: { key: GAME_FIXED_PAYOUTS_KEY },
      update: { value: JSON.stringify(merged) },
      create: {
        key: GAME_FIXED_PAYOUTS_KEY,
        value: JSON.stringify(merged),
        description: 'Montants fixes des gains par jeu, appliqués à toutes les loteries',
      },
    });

    // Maintenir l'ancien réglage pour les écrans/composants qui le lisent encore.
    if (dto.mariageGratuitPayout !== undefined) {
      await this.prisma.systemSetting.upsert({
        where: { key: 'MARIAGE_GRATUIT_PAYOUT' },
        update: { value: String(dto.mariageGratuitPayout) },
        create: {
          key: 'MARIAGE_GRATUIT_PAYOUT',
          value: String(dto.mariageGratuitPayout),
          description: 'Montant du gain attribué pour un Mariage Gratuit gagnant (HTG)',
        },
      });

      // Garder la mention imprimée sur les tickets cohérente avec le montant.
      // Une mention personnalisée par l'admin est laissée intacte.
      const noteSetting = await this.prisma.systemSetting.findUnique({
        where: { key: 'MARIAGE_GRATUIT_NOTE' },
      });
      if (!noteSetting?.value || /^MARYAJ\s+GRATIS/i.test(noteSetting.value)) {
        const note = `MARYAJ GRATIS ${dto.mariageGratuitPayout} GDES`;
        await this.prisma.systemSetting.upsert({
          where: { key: 'MARIAGE_GRATUIT_NOTE' },
          update: { value: note },
          create: {
            key: 'MARIAGE_GRATUIT_NOTE',
            value: note,
            description: 'Mention de mariage gratuit imprimée sur les tickets',
          },
        });
      }
    }

    await this.auditService.log({
      userId,
      action: 'GAME_FIXED_PAYOUTS_UPDATED',
      resource: `SystemSetting:${GAME_FIXED_PAYOUTS_KEY}`,
      oldPayload: existing,
      newPayload: merged,
    });

    this.logger.log(`Montants fixes des gains mis à jour par l’administrateur ${userId}`);
  }

  /**
   * Récupère les paramètres de configuration système et la devise active
   */
  async getSettings() {
    await this.ensureVirginHandoverOnce();
    const settings = await this.prisma.systemSetting.findMany();
    const map = new Map(settings.map((s) => [s.key, s.value]));

    const defaultCurrency = (map.get('DEFAULT_CURRENCY') as Currency) || Currency.HTG;
    const currencySymbol = map.get('CURRENCY_SYMBOL') || (defaultCurrency === Currency.HTG ? 'G' : '$');
    
    let supportedCurrencies = ['HTG', 'USD'];
    try {
      if (map.has('SUPPORTED_CURRENCIES')) {
        supportedCurrencies = JSON.parse(map.get('SUPPORTED_CURRENCIES') || '[]');
      }
    } catch {
      supportedCurrencies = ['HTG', 'USD'];
    }

    const fixedPayouts = this.normalizeGameFixedPayouts(
      this.parseJson(map.get(GAME_FIXED_PAYOUTS_KEY)),
    );

    const lottery = {
      companyName: map.get('COMPANY_NAME') || 'ROE BOLET',
      companySlogan: map.get('COMPANY_SLOGAN') || 'Juétwèt',
      companyPhone: map.get('COMPANY_PHONE') || '42327120',
      companyAddress: map.get('COMPANY_ADDRESS') || 'Port-au-Prince, Haïti',
      bankRef: map.get('COMPANY_BANK_REF') || 'Bank 6',
      logoUrl: map.get('COMPANY_LOGO_URL') || '',
      ticketHeaderNote: map.get('TICKET_HEADER_NOTE') || '*** ORIGINAL FICHE ***',
      ticketFooterNote: map.get('TICKET_FOOTER_NOTE') || 'FICH SA VALAB SELMAN POU 90 JOU. FICHE PAYABLE AU PORTEUR.',
      ticketProviderInfo: map.get('TICKET_PROVIDER_INFO') || 'ROE-TECH',
      ticketValidityDays: Number(map.get('TICKET_VALIDITY_DAYS') || '90'),
      mariageGratuitNote: map.get('MARIAGE_GRATUIT_NOTE') || 'MARYAJ GRATIS 1500 GDES',
      mariageGratuitPayout:
        fixedPayouts?.mariageGratuitPayout ??
        Number(map.get('MARIAGE_GRATUIT_PAYOUT') || '1500'),
      fixedPayouts,
    };

    return {
      defaultCurrency,
      currencySymbol,
      currencyName: defaultCurrency === Currency.HTG ? 'Gourde Haïtienne' : 'Dollar Américain',
      supportedCurrencies,
      isHtgDefault: defaultCurrency === Currency.HTG,
      lottery,
    };
  }

  /**
   * Modifie la devise officielle de la plateforme (Priorité HTG)
   */
  async updateCurrency(dto: UpdateCurrencyDto, userId: string) {
    const symbol = dto.currency === Currency.HTG ? 'G' : dto.currency === Currency.USD ? '$' : 'RD$';

    const oldSetting = await this.prisma.systemSetting.findUnique({
      where: { key: 'DEFAULT_CURRENCY' },
    });

    await this.prisma.systemSetting.upsert({
      where: { key: 'DEFAULT_CURRENCY' },
      update: { value: dto.currency },
      create: {
        key: 'DEFAULT_CURRENCY',
        value: dto.currency,
        description: 'Devise monétaire principale de la plateforme',
      },
    });

    await this.prisma.systemSetting.upsert({
      where: { key: 'CURRENCY_SYMBOL' },
      update: { value: symbol },
      create: {
        key: 'CURRENCY_SYMBOL',
        value: symbol,
        description: 'Symbole monétaire usuel',
      },
    });

    // Piste d'audit
    await this.auditService.log({
      userId,
      action: 'SYSTEM_CURRENCY_CHANGED',
      resource: 'SystemSetting:DEFAULT_CURRENCY',
      oldPayload: { currency: oldSetting?.value || 'HTG' },
      newPayload: { currency: dto.currency, symbol },
    });

    this.logger.log(`Devise de la plateforme mise à jour : ${dto.currency} (${symbol}) par l’administrateur ${userId}`);

    return this.getSettings();
  }

  /**
   * Consultation de la dernière version Android POS et lien de mise à jour directe
   */
  async getAppUpdateInfo() {
    const settings = await this.prisma.systemSetting.findMany({
      where: {
        key: { in: ['ANDROID_LATEST_VERSION', 'ANDROID_LATEST_CODE', 'ANDROID_APK_URL', 'ANDROID_CHANGELOG', 'ANDROID_FORCE_UPDATE'] },
      },
    });
    const map = new Map(settings.map((s) => [s.key, s.value]));

    return {
      latestVersionName: map.get('ANDROID_LATEST_VERSION') || '1.0.3',
      latestVersionCode: Number(map.get('ANDROID_LATEST_CODE') || '4'),
      apkUrl: map.get('ANDROID_APK_URL') || 'https://frontendroe.vercel.app/download/roe-bolet-vendor.apk',
      changelog: map.get('ANDROID_CHANGELOG') || 'Mise à jour v1.0.3 : Clarté visuelle blanc & bleu, session terminal prolongée 30 jours, rapport de contrôle optimisé et résilience 401.',
      isMandatory: map.get('ANDROID_FORCE_UPDATE') === 'true',
    };
  }

  /**
   * Modifie les informations de la loterie / borlette pour l'entête et le pied de page des tickets
   */
  async updateLotterySettings(dto: UpdateLotterySettingsDto, userId: string) {
    const keysMap: Record<string, string | undefined> = {
      COMPANY_NAME: dto.companyName,
      COMPANY_SLOGAN: dto.companySlogan,
      COMPANY_PHONE: dto.companyPhone,
      COMPANY_ADDRESS: dto.companyAddress,
      COMPANY_BANK_REF: dto.bankRef,
      COMPANY_LOGO_URL: dto.logoUrl,
      TICKET_HEADER_NOTE: dto.ticketHeaderNote,
      TICKET_FOOTER_NOTE: dto.ticketFooterNote,
      TICKET_PROVIDER_INFO: dto.ticketProviderInfo,
      TICKET_VALIDITY_DAYS: dto.ticketValidityDays !== undefined ? String(dto.ticketValidityDays) : undefined,
      MARIAGE_GRATUIT_NOTE: dto.mariageGratuitNote,
      MARIAGE_GRATUIT_PAYOUT: dto.mariageGratuitPayout !== undefined ? String(dto.mariageGratuitPayout) : undefined,
    };

    for (const [key, value] of Object.entries(keysMap)) {
      if (value !== undefined) {
        await this.prisma.systemSetting.upsert({
          where: { key },
          update: { value },
          create: { key, value, description: `Paramètre loterie: ${key}` },
        });
      }
    }

    if (this.hasGamePayoutFields(dto)) {
      await this.persistGameFixedPayouts(dto, userId);
    }

    await this.auditService.log({
      userId,
      action: 'LOTTERY_SETTINGS_UPDATED',
      resource: 'SystemSetting:Lottery',
      newPayload: dto,
    });

    this.logger.log(`Paramètres de loterie mis à jour par l’administrateur ${userId}`);

    return this.getSettings();
  }

  /**
   * Enregistrement dédié des montants fixes de gains (toutes loteries).
   */
  async updateGameFixedPayouts(dto: GameFixedPayoutsDto, userId: string) {
    await this.persistGameFixedPayouts(dto, userId);
    return this.getSettings();
  }

  /**
   * Retire le paramétrage global : le moteur réutilise alors les anciens
   * multiplicateurs configurés par loterie. Action volontaire et auditée.
   */
  async resetGameFixedPayouts(userId: string) {
    const existing = await this.prisma.systemSetting.findUnique({
      where: { key: GAME_FIXED_PAYOUTS_KEY },
    });

    await this.prisma.systemSetting.deleteMany({
      where: { key: GAME_FIXED_PAYOUTS_KEY },
    });

    await this.auditService.log({
      userId,
      action: 'GAME_FIXED_PAYOUTS_RESET',
      resource: `SystemSetting:${GAME_FIXED_PAYOUTS_KEY}`,
      oldPayload: this.parseJson(existing?.value) as any,
      newPayload: null,
    });

    this.logger.warn(`Montants fixes des gains réinitialisés par l’administrateur ${userId}`);

    return this.getSettings();
  }

  /**
   * Normalise les options de remise à zéro globale.
   *
   * Le paramètre booléen historique reste supporté (true = ancien reset total).
   * Les combinaisons impossibles sont rejetées avec un message explicite afin
   * d'éviter de laisser la base dans un état incohérent.
   */
  private normalizePlatformResetOptions(
    options: boolean | PlatformResetOptions = {},
  ): NormalizedPlatformResetOptions {
    const legacy = typeof options === 'boolean';
    const raw: PlatformResetOptions = legacy ? { deleteVendors: options } : options || {};

    const deleteVendors = raw.deleteVendors ?? true;
    const deleteSalesHistory = raw.deleteSalesHistory ?? true;
    const deleteDraws = raw.deleteDraws ?? true;

    if (deleteVendors && !deleteSalesHistory) {
      throw new BadRequestException(
        "La suppression des vendeurs exige aussi la suppression de l'historique des ventes (tickets et transactions).",
      );
    }

    if (deleteDraws && !deleteSalesHistory) {
      throw new BadRequestException(
        "Les tirages ne peuvent pas être supprimés tant que des tickets existent. Activez d'abord la suppression de l'historique des ventes.",
      );
    }

    return {
      deleteVendors,
      // Un vendeur ne peut pas être supprimé s'il conserve des commissions,
      // des tickets ou des transactions. On force donc les dépendances.
      deleteDevices: deleteVendors ? true : (raw.deleteDevices ?? false),
      deleteSalesHistory,
      deleteDraws,
      deleteBlockedNumbers: raw.deleteBlockedNumbers ?? true,
      deleteCommissions: deleteVendors ? true : (raw.deleteCommissions ?? false),
      deleteAuditLogs: raw.deleteAuditLogs ?? true,
      resetVendorBalances: deleteVendors ? false : (raw.resetVendorBalances ?? true),
      // Le chemin historique (booléen) conservait la mise minimum à 1 G.
      resetMinBetAmounts: raw.resetMinBetAmounts ?? legacy,
    };
  }

  /**
   * Remise à zéro paramétrable de la plateforme.
   *
   * Par défaut (nouvel appel sans option), les vendeurs sont supprimés pour
   * conserver strictement l'ancien comportement. L'admin web envoie toujours
   * des options explicites.
   *
   * Modes principaux :
   * - conserver les vendeurs : `deleteVendors = false` ;
   * - plateforme totalement vierge : `deleteVendors = true` ;
   * - effacer uniquement certaines catégories (tirages, audits, blocages...).
   */
  async resetPlatformData(
    userId?: string,
    options: boolean | PlatformResetOptions = {},
  ) {
    const opts = this.normalizePlatformResetOptions(options);

    const result = await this.prisma.$transaction(async (tx) => {
      let transactionsDeleted = 0;
      let ticketsDeleted = 0;

      if (opts.deleteSalesHistory) {
        // Les transactions référencent éventuellement les tickets : les
        // supprimer d'abord évite toute violation de clé étrangère.
        transactionsDeleted = (await tx.transaction.deleteMany({})).count;
        ticketsDeleted = (await tx.ticket.deleteMany({})).count;
      }

      const drawsDeleted = opts.deleteDraws
        ? (await tx.draw.deleteMany({})).count
        : 0;

      const blockedNumbersDeleted = opts.deleteBlockedNumbers
        ? (await tx.blockedNumber.deleteMany({})).count
        : 0;

      const commissionsDeleted = opts.deleteCommissions
        ? (await tx.commission.deleteMany({})).count
        : 0;

      const devicesDeleted = opts.deleteDevices
        ? (await tx.device.deleteMany({})).count
        : 0;

      const auditLogsDeleted = opts.deleteAuditLogs
        ? (await tx.auditLog.deleteMany({})).count
        : 0;

      let vendorsDeleted = 0;
      let vendorBalancesReset = 0;

      if (opts.deleteVendors) {
        const vendorUsers = await tx.user.findMany({
          where: { role: Role.VENDOR },
          select: { id: true },
        });
        const vendorUserIds = vendorUsers.map((u) => u.id);

        if (vendorUserIds.length > 0) {
          await tx.refreshToken.deleteMany({
            where: { userId: { in: vendorUserIds } },
          });

          // Si l'admin conserve les journaux d'audit, on détache simplement
          // les entrées des utilisateurs vendeurs avant leur suppression.
          if (!opts.deleteAuditLogs) {
            await tx.auditLog.updateMany({
              where: { userId: { in: vendorUserIds } },
              data: { userId: null },
            });
          }
        }

        vendorsDeleted = (await tx.vendor.deleteMany({})).count;
        await tx.user.deleteMany({ where: { role: Role.VENDOR } });
      } else if (opts.resetVendorBalances) {
        const reset = await tx.vendor.updateMany({
          data: { currentBalance: 0 },
        });
        vendorBalancesReset = reset.count;
      }

      if (opts.resetMinBetAmounts) {
        await tx.game.updateMany({ data: { minBetAmount: 1.0 } });
      }

      return {
        transactionsDeleted,
        ticketsDeleted,
        drawsDeleted,
        devicesDeleted,
        blockedNumbersDeleted,
        commissionsDeleted,
        auditLogsDeleted,
        vendorsDeleted,
        vendorBalancesReset,
        options: opts,
      };
    });

    if (userId) {
      await this.auditService.log({
        userId,
        action: 'PLATFORM_RESET_TO_VIRGIN',
        resource: 'Database:FullReset',
        newPayload: result,
      });
    }

    this.logger.warn(
      `🧹 Plateforme remise à zéro avec succès : ${JSON.stringify(result)}`,
    );

    const cleared: string[] = [];
    if (opts.deleteSalesHistory) cleared.push('tickets et transactions');
    if (opts.deleteDraws) cleared.push('tirages');
    if (opts.deleteBlockedNumbers) cleared.push('numéros bloqués');
    if (opts.deleteAuditLogs) cleared.push('journaux d’audit');
    if (opts.deleteDevices) cleared.push('terminaux');
    if (opts.deleteCommissions) cleared.push('taux de commission');
    if (opts.resetVendorBalances) cleared.push('soldes vendeurs (remis à 0 G)');

    const message = opts.deleteVendors
      ? 'La base de données a été vidée : vendeurs, terminaux, historique des ventes et données sélectionnées ont été supprimés. La plateforme est vierge.'
      : `Les comptes vendeurs ont été conservés. Éléments traités : ${
          cleared.length > 0 ? cleared.join(', ') : 'aucun'
        }.`;

    return {
      success: true,
      message,
      details: result,
    };
  }
}

