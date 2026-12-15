import {
  BadRequestException,
  ForbiddenException,
  Body,
  Controller,
  Get,
  Ip,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { PhaService } from './pha.service';
import { CreateMedicineDto } from './dto/create-medicine.dto';
import { ReceiveStockDto } from './dto/receive-stock.dto';
import { CreatePrescriptionDto } from './dto/create-prescription.dto';
import { UpdateMedicineDto } from './dto/update-medicine.dto';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { StockInDto } from './dto/stock-in.dto';
import { CancelPrescriptionDto } from './dto/cancel-prescription.dto';
import { AuthenticatedRequest } from '../core/guards/jwt-auth.guard';
import { Roles } from '../core/decorators/roles.decorator';

@Controller('pha')

export class PhaController {
  constructor(private readonly phaService: PhaService) {}

  @Get(['medicines', 'items'])
  @Roles('ADMIN', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
  listMedicines(@Req() req: AuthenticatedRequest, @Query('q') q?: string) {
    return this.phaService.listMedicines(q, req.user?.role);
  }

  @Post(['medicines', 'items'])
  @Roles('ADMIN', 'PHARMACY')
  createMedicine(@Body() dto: CreateMedicineDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    if (dto.isDummy === false && req.user.role !== 'ADMIN') {
      throw new ForbiddenException('Item operasional baru memerlukan akses administrator.');
    }
    return this.phaService.createMedicine(dto, req.user.sub, ip);
  }

  @Patch('items/:id')
  @Roles('ADMIN', 'PHARMACY')
  updateMedicine(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateMedicineDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.phaService.updateMedicine(id, dto, req.user.sub, ip);
  }

  @Post('medicines/:id/receive-stock')
  @Roles('ADMIN', 'PHARMACY')
  receiveStock(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ReceiveStockDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.phaService.receiveStock(id, dto, req.user.sub, ip);
  }

  @Get('batches')
  @Roles('ADMIN', 'PHARMACY')
  listBatches(
    @Query('medicineId') medicineId?: string,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.phaService.listBatches({ medicineId, q, status, page, pageSize });
  }

  @Post('batches/stock-in')
  @Roles('ADMIN', 'PHARMACY')
  stockIn(@Body() dto: StockInDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    const { medicineId, ...stockDto } = dto;
    return this.phaService.receiveStock(medicineId, stockDto, req.user.sub, ip);
  }

  @Post('batches/adjust')
  @Roles('ADMIN', 'PHARMACY')
  adjustStock(
    @Body() dto: AdjustStockDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.phaService.adjustStock(dto.medicineId, dto, req.user.sub, ip);
  }

  @Get('prescriptions')
  @Roles('ADMIN', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
  listPrescriptions(
    @Req() req: AuthenticatedRequest,
    @Query('status') status?: string,
    @Query('date') date?: string,
    @Query('q') q?: string,
    @Query('visitId') visitId?: string,
    @Query('invoiceId') invoiceId?: string,
    @Query('prescriptionId') prescriptionId?: string,
  ) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    const role = req.user.role;
    const pharmacyStation = role === 'ADMIN' || role === 'PHARMACY';
    if ((visitId || invoiceId || prescriptionId) && !pharmacyStation) {
      throw new ForbiddenException('Pencarian barcode resep hanya tersedia di farmasi.');
    }
    if ([visitId, invoiceId, prescriptionId].filter(Boolean).length > 1) {
      throw new BadRequestException('Gunakan satu referensi barcode untuk pencarian resep.');
    }
    return this.phaService.listPrescriptions({ status, date, q, visitId, invoiceId, prescriptionId }, pharmacyStation, req.user);
  }

  @Get('prescriptions/:id')
  @Roles('ADMIN', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
  getPrescription(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: AuthenticatedRequest) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.phaService.getPrescription(id, req.user);
  }

  @Post('prescriptions')
  @Roles('DOCTOR')
  createPrescription(@Body() dto: CreatePrescriptionDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.phaService.createPrescription(dto, req.user.sub, req.user.role, ip);
  }

  @Post('prescriptions/:id/verify')
  @Roles('ADMIN', 'PHARMACY')
  verifyPrescription(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.phaService.verifyPrescription(id, req.user.sub, ip);
  }

  @Post('prescriptions/:id/dispense')
  @Roles('ADMIN', 'PHARMACY')
  dispensePrescription(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.phaService.dispensePrescription(id, req.user.sub, ip);
  }

  @Post('prescriptions/:id/cancel')
  @Roles('ADMIN', 'DOCTOR', 'PHARMACY')
  cancelPrescription(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CancelPrescriptionDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.phaService.cancelPrescription(id, dto.reason, req.user.sub, req.user.role, ip);
  }

  @Get('stock-movements')
  @Roles('ADMIN', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
  listStockMovements(
    @Query('medicineId') medicineId?: string,
    @Query('batchId') batchId?: string,
    @Query('movementType') movementType?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.phaService.listStockMovements({ medicineId, batchId, movementType, from, to });
  }
}
