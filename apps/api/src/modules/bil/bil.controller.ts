import {
  Body,
  Controller,
  Get,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticatedRequest } from '../core/guards/jwt-auth.guard';
import { Roles } from '../core/decorators/roles.decorator';
import { BilService } from './bil.service';
import { GenerateInvoiceDto } from './dto/generate-invoice.dto';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { VoidInvoiceDto } from './dto/void-invoice.dto';
import { InvoiceQueryDto } from './dto/invoice-query.dto';

@Controller('bil')

export class BilController {
  constructor(private readonly bilService: BilService) {}

  @Get('invoices')
  @Roles('ADMIN', 'CASHIER', 'MANAGEMENT')
  listInvoices(@Query() query: InvoiceQueryDto) {
    return this.bilService.listInvoices(query);
  }

  @Get('outpatient-ready')
  @Roles('ADMIN', 'CASHIER')
  listReadyOutpatientVisits() {
    return this.bilService.listReadyOutpatientVisits();
  }

  @Get('outpatient-checkout/:id')
  @Roles('ADMIN', 'CASHIER')
  getOutpatientCheckout(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.bilService.getOutpatientCheckout(id);
  }

  @Get('invoices/:id')
  @Roles('ADMIN', 'CASHIER', 'MANAGEMENT')
  getInvoice(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.bilService.getInvoice(id);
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

  @Post('invoices/:id/issue')
  @Roles('ADMIN', 'CASHIER')
  issueInvoice(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bilService.issueInvoice(id, req.user.sub, ip);
  }

  @Post('invoices/:id/payments')
  @Roles('ADMIN', 'CASHIER')
  recordPayment(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreatePaymentDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bilService.recordPayment(id, dto, req.user.sub, ip);
  }

  @Post('invoices/:id/void')
  @Roles('ADMIN', 'CASHIER')
  voidInvoice(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: VoidInvoiceDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bilService.voidInvoice(id, dto.reason, req.user.sub, ip);
  }

  @Get('summary/daily')
  @Roles('ADMIN', 'CASHIER', 'MANAGEMENT')
  dailySummary(@Query('date') date?: string) {
    return this.bilService.dailySummary(date);
  }
}
