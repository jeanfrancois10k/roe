import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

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
 * Remise à zéro des données d'un seul vendeur, sans toucher aux autres
 * vendeurs ni aux paramètres globaux de la plateforme.
 */
export class ResetVendorDataDto {
  @ApiPropertyOptional({
    example: true,
    description: 'Supprimer les tickets du vendeur.',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  deleteTickets?: boolean;

  @ApiPropertyOptional({
    example: true,
    description:
      'Supprimer les transactions du vendeur. Forcé à vrai lorsque les tickets sont supprimés (contrainte de clé étrangère).',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  deleteTransactions?: boolean;

  @ApiPropertyOptional({
    example: false,
    description: 'Supprimer les terminaux Android liés au vendeur.',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  deleteDevices?: boolean;

  @ApiPropertyOptional({
    example: false,
    description: 'Supprimer les taux de commission personnalisés du vendeur.',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  resetCommissions?: boolean;

  @ApiPropertyOptional({
    example: true,
    description: 'Remettre le solde disponible du vendeur à 0 G.',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  resetBalance?: boolean;

  @ApiPropertyOptional({
    example: false,
    description:
      'Forcer la remise à zéro même si le vendeur a des gains gagnants non payés.',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  force?: boolean;
}
