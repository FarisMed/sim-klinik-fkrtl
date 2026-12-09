import { IsIn, IsOptional, Matches } from 'class-validator';

export class FinanceExportQuery {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to!: string;

  @IsIn(['OPERATIONAL', 'SYNTHETIC'])
  scope!: 'OPERATIONAL' | 'SYNTHETIC';

  @IsOptional()
  @IsIn(['TRANSACTIONS', 'BASELINE', 'BOTH'])
  history: 'TRANSACTIONS' | 'BASELINE' | 'BOTH' = 'TRANSACTIONS';
}
