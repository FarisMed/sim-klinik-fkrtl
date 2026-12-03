import {
  Body,
  Controller,
  Get,
  Ip,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { BilService } from './bil.service';
import { GenerateInvoiceDto } from './dto/generate-invoice.dto';
import { RecordPaymentDto } from './dto/record-payment.dto';
import { VoidInvoiceDto } from './dto/void-invoice.dto';
import { AuthenticatedRequest, JwtAuthGuard } from '../core/guards/jwt-auth.guard';
import { RolesGuard } from '../core/guards/roles.guard';
import { Roles } from '../core/decorators/roles.decorator';

@Controller('bil')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BilController {
  constructor(private readonly bilService: BilService) {}

  @Get('invoices')
  @Roles('ADMIN', 'CASHIER', 'MANAGEMENT')
  listInvoices(@Query('status') status?: string) {
    return this.bilService.listInvoices(status);
  }

  @Get('invoices/by-registration/:registrationId')
  @Roles('ADMIN', 'CASHIER', 'REGISTRATION', 'MANAGEMENT')
  getByRegistration(@Param('registrationId') registrationId: string) {
    return this.bilService.getByRegistrationId(registrationId);
  }

  @Post('invoices/generate')
  @Roles('ADMIN', 'CASHIER')
  generateInvoice(
    @Body() dto: GenerateInvoiceDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bilService.generateInvoice(dto, req.user.sub, ip);
  }

  @Post('invoices/:id/payments')
  @Roles('ADMIN', 'CASHIER')
  recordPayment(
    @Param('id') id: string,
    @Body() dto: RecordPaymentDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bilService.recordPayment(id, dto, req.user.sub, ip);
  }

  @Patch('invoices/:id/void')
  @Roles('ADMIN', 'CASHIER')
  voidInvoice(
    @Param('id') id: string,
    @Body() dto: VoidInvoiceDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bilService.voidInvoice(id, dto, req.user.sub, ip);
  }
}
