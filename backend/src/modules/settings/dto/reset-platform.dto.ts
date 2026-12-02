import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Accepte les booléens JSON ainsi que les chaînes "true"/"false" envoyées par
 * certains clients. Une valeur absente reste `undefined` afin de laisser le
 * service appliquer ses valeurs par défaut.
 */
const ToBoolean = () =>
  Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    if (typeof value === 'string') {
      return ['true', '1', 'yes', 'oui', 'on'].includes(value.trim().toLowerCase());
    }
    return Boolean(value);
  });

/**
 * Structure paramétrable de la remise à zéro globale de la plateforme.
 *
 * Les valeurs par défaut reproduisent l'ancien comportement (remise à zéro
 * complète), sauf pour `resetMinBetAmounts` qui n'écrase plus les mises
 * minimum configurées par jeu. L'admin web envoie explicitement chaque option.
 */
export class ResetPlatformDto {
  @ApiPropertyOptional({
    example: false,
    description: 'Supprimer aussi les comptes vendeurs (et leurs utilisateurs).',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  deleteVendors?: boolean;

  @ApiPropertyOptional({
    example: false,
    description:
      'Supprimer les terminaux Android. Par défaut : uniquement si les vendeurs sont supprimés.',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  deleteDevices?: boolean;

  @ApiPropertyOptional({
    example: true,
    description: 'Supprimer tous les tickets et toutes les transactions.',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  deleteSalesHistory?: boolean;

  @ApiPropertyOptional({
    example: true,
    description: 'Supprimer tous les tirages. Nécessite la suppression de l’historique des ventes.',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  deleteDraws?: boolean;

  @ApiPropertyOptional({
    example: true,
    description: 'Supprimer les numéros bloqués et les plafonds par numéro.',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  deleteBlockedNumbers?: boolean;

  @ApiPropertyOptional({
    example: false,
    description:
      'Supprimer les taux de commission personnalisés. Par défaut : uniquement si les vendeurs sont supprimés.',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  deleteCommissions?: boolean;

  @ApiPropertyOptional({
    example: true,
    description: 'Purger les journaux d’audit.',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  deleteAuditLogs?: boolean;

  @ApiPropertyOptional({
    example: true,
    description:
      'Remettre à 0 le solde de chaque vendeur conservé. Par défaut : vrai lorsque les vendeurs sont conservés.',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  resetVendorBalances?: boolean;

  @ApiPropertyOptional({
    example: false,
    description: 'Réappliquer la mise minimum de 1 G à tous les jeux officiels.',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  resetMinBetAmounts?: boolean;
}
