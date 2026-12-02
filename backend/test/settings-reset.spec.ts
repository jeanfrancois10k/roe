import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SettingsService } from '../src/modules/settings/settings.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuditService } from '../src/modules/audit/audit.service';

describe('SettingsService (Remise à zéro paramétrable)', () => {
  let service: SettingsService;
  let prismaMock: any;
  let auditMock: any;

  const count = (value = 1) => ({ count: value });

  beforeEach(async () => {
    prismaMock = {
      transaction: { deleteMany: jest.fn().mockResolvedValue(count(5)) },
      ticket: { deleteMany: jest.fn().mockResolvedValue(count(4)) },
      draw: { deleteMany: jest.fn().mockResolvedValue(count(3)) },
      blockedNumber: { deleteMany: jest.fn().mockResolvedValue(count(2)) },
      commission: { deleteMany: jest.fn().mockResolvedValue(count(6)) },
      device: { deleteMany: jest.fn().mockResolvedValue(count(2)) },
      auditLog: {
        deleteMany: jest.fn().mockResolvedValue(count(8)),
        updateMany: jest.fn().mockResolvedValue(count(1)),
      },
      user: {
        findMany: jest.fn().mockResolvedValue([{ id: 'u-vendor-1' }]),
        deleteMany: jest.fn().mockResolvedValue(count(1)),
      },
      refreshToken: { deleteMany: jest.fn().mockResolvedValue(count(1)) },
      vendor: {
        deleteMany: jest.fn().mockResolvedValue(count(2)),
        updateMany: jest.fn().mockResolvedValue(count(2)),
      },
      game: { updateMany: jest.fn().mockResolvedValue(count(6)) },
      $transaction: jest.fn((callback) => callback(prismaMock)),
    };

    auditMock = { log: jest.fn().mockResolvedValue(true) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettingsService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AuditService, useValue: auditMock },
      ],
    }).compile();

    service = module.get<SettingsService>(SettingsService);
  });

  it('doit conserver les vendeurs et remettre leurs soldes à 0 par défaut', async () => {
    const res = await service.resetPlatformData('admin-1', {
      deleteVendors: false,
    });

    expect(prismaMock.vendor.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.user.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.vendor.updateMany).toHaveBeenCalledWith({
      data: { currentBalance: 0 },
    });
    // Les terminaux et commissions sont conservés par défaut avec les vendeurs.
    expect(prismaMock.device.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.commission.deleteMany).not.toHaveBeenCalled();
    // L'historique et les tirages sont bien purgés.
    expect(prismaMock.transaction.deleteMany).toHaveBeenCalled();
    expect(prismaMock.ticket.deleteMany).toHaveBeenCalled();
    expect(prismaMock.draw.deleteMany).toHaveBeenCalled();

    expect(res.success).toBe(true);
    expect(res.details.vendorsDeleted).toBe(0);
    expect(res.details.vendorBalancesReset).toBe(2);
    expect(res.details.options.deleteVendors).toBe(false);
    expect(auditMock.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'PLATFORM_RESET_TO_VIRGIN' }),
    );
  });

  it('doit permettre de ne purger aucune donnée et de tout conserver', async () => {
    const res = await service.resetPlatformData('admin-1', {
      deleteVendors: false,
      deleteSalesHistory: false,
      deleteDraws: false,
      deleteBlockedNumbers: false,
      deleteAuditLogs: false,
      resetVendorBalances: false,
    });

    expect(prismaMock.transaction.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.ticket.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.draw.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.blockedNumber.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.auditLog.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.vendor.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.vendor.deleteMany).not.toHaveBeenCalled();
    expect(res.details.transactionsDeleted).toBe(0);
    expect(res.details.ticketsDeleted).toBe(0);
  });

  it('doit refuser de supprimer les tirages si les tickets sont conservés', async () => {
    await expect(
      service.resetPlatformData('admin-1', {
        deleteVendors: false,
        deleteSalesHistory: false,
        deleteDraws: true,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('doit détacher les journaux d’audit si les vendeurs sont supprimés sans purger les audits', async () => {
    await service.resetPlatformData('admin-1', {
      deleteVendors: true,
      deleteAuditLogs: false,
    });

    expect(prismaMock.auditLog.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.auditLog.updateMany).toHaveBeenCalledWith({
      where: { userId: { in: ['u-vendor-1'] } },
      data: { userId: null },
    });
    expect(prismaMock.vendor.deleteMany).toHaveBeenCalled();
    expect(prismaMock.user.deleteMany).toHaveBeenCalled();
  });

  it('doit conserver l’ancien comportement du chemin booléen historique', async () => {
    const res = await service.resetPlatformData(undefined, true);

    expect(prismaMock.vendor.deleteMany).toHaveBeenCalled();
    expect(prismaMock.user.deleteMany).toHaveBeenCalled();
    expect(prismaMock.refreshToken.deleteMany).toHaveBeenCalled();
    expect(prismaMock.device.deleteMany).toHaveBeenCalled();
    expect(prismaMock.commission.deleteMany).toHaveBeenCalled();
    expect(prismaMock.game.updateMany).toHaveBeenCalledWith({
      data: { minBetAmount: 1.0 },
    });
    expect(prismaMock.vendor.updateMany).not.toHaveBeenCalled();
    expect(res.details.vendorsDeleted).toBe(2);
    // Aucun utilisateur admin fourni : pas d'audit.
    expect(auditMock.log).not.toHaveBeenCalled();
  });
});
