import { Type } from 'class-transformer';
import { IsNumber, IsOptional, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Montants fixes (en gourdes) payés au gagnant, indépendamment de la mise.
 *
 * Ces champs sont globaux : ils s'appliquent à toutes les loteries officielles.
 * Un champ laissé vide conserve le calcul historique par multiplicateur pour
 * le jeu concerné. C'est ce qui permet de déployer ce réglage sans modifier
 * immédiatement les gains déjà en production.
 */
export class GameFixedPayoutsDto {
  @ApiPropertyOptional({ example: 500, description: 'Gain fixe du 1er lot Bòlèt (HTG)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100000000)
  firstLotPayout?: number;

  @ApiPropertyOptional({ example: 200, description: 'Gain fixe du 2e lot Bòlèt (HTG)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100000000)
  secondLotPayout?: number;

  @ApiPropertyOptional({ example: 100, description: 'Gain fixe du 3e lot Bòlèt (HTG)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100000000)
  thirdLotPayout?: number;

  @ApiPropertyOptional({ example: 1000, description: 'Gain fixe d\'un Mariage payant gagnant (HTG)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100000000)
  mariagePayout?: number;

  @ApiPropertyOptional({ example: 1500, description: 'Gain fixe d\'un Mariage Gratis gagnant (HTG)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100000000)
  mariageGratuitPayout?: number;

  @ApiPropertyOptional({ example: 500, description: 'Gain fixe d\'un Loto 3 gagnant (HTG)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100000000)
  loto3Payout?: number;

  @ApiPropertyOptional({ example: 5000, description: 'Gain fixe d\'un Loto 4 gagnant (HTG)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100000000)
  loto4Payout?: number;

  @ApiPropertyOptional({ example: 25000, description: 'Gain fixe d\'un Loto 5 gagnant (HTG)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100000000)
  loto5Payout?: number;
}
