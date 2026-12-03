import {
  Body,
  Controller,
  Get,
  Ip,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { PhaService } from './pha.service';
import { CreateMedicineDto } from './dto/create-medicine.dto';
import { ReceiveStockDto } from './dto/receive-stock.dto';
import { CreatePrescriptionDto } from './dto/create-prescription.dto';
import { AuthenticatedRequest, JwtAuthGuard } from '../core/guards/jwt-auth.guard';
import { RolesGuard } from '../core/guards/roles.guard';
import { Roles } from '../core/decorators/roles.decorator';

@Controller('pha')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PhaController {
  constructor(private readonly phaService: PhaService) {}

  @Get('medicines')
  @Roles('ADMIN', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
  listMedicines(@Query('q') q?: string) {
    return this.phaService.listMedicines(q);
  }

  @Post('medicines')
  @Roles('ADMIN', 'PHARMACY')
  createMedicine(
    @Body() dto: CreateMedicineDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.phaService.createMedicine(dto, req.user.sub, ip);
  }

  @Post('medicines/:id/receive-stock')
  @Roles('ADMIN', 'PHARMACY')
  receiveStock(
    @Param('id') id: string,
    @Body() dto: ReceiveStockDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.phaService.receiveStock(id, dto, req.user.sub, ip);
  }

  @Get('prescriptions')
  @Roles('ADMIN', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
  listPrescriptions(@Query('status') status?: string) {
    return this.phaService.listPrescriptions(status);
  }

  @Post('prescriptions')
  @Roles('ADMIN', 'DOCTOR')
  createPrescription(
    @Body() dto: CreatePrescriptionDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.phaService.createPrescription(dto, req.user.sub, ip);
  }

  @Post('prescriptions/:id/dispense')
  @Roles('ADMIN', 'PHARMACY')
  dispensePrescription(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.phaService.dispensePrescription(id, req.user.sub, ip);
  }
}
