import { IsUUID } from 'class-validator';
import { ReceiveStockDto } from './receive-stock.dto';

export class StockInDto extends ReceiveStockDto {
  @IsUUID()
  medicineId!: string;
}
