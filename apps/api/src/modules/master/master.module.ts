import { Body, Controller, DefaultValuePipe, Get, Header, Ip, Module, Param, ParseIntPipe, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import type { AuthenticatedRequest } from '../core/guards/jwt-auth.guard';
import { Roles } from '../core/decorators/roles.decorator';
import { CoreModule } from '../core/core.module';
import { RegModule } from '../reg/reg.module';
import { MasterService } from './master.service';

@Controller('master')
@Roles('ADMIN')
class MasterController {
  constructor(private readonly master: MasterService) {}

  @Get('schema')
  @Header('Cache-Control', 'no-store')
  schema() { return this.master.schema(); }

  @Get('options')
  @Header('Cache-Control', 'no-store')
  options() { return this.master.options(); }

  @Get('staff')
  @Header('Cache-Control', 'no-store')
  staff() { return this.master.staff(); }

  @Get('staff/:id')
  @Header('Cache-Control', 'no-store')
  staffProfile(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    return this.master.staffProfile(id, { id: req.user!.sub, ip });
  }

  @Get('medicines')
  @Header('Cache-Control', 'no-store')
  medicines(@Query('q') q?: string) { return this.master.medicines(q); }

  @Get('print-profile')
  @Header('Cache-Control', 'no-store')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
  printProfile() { return this.master.printProfile(); }

  @Get('catalogs/:catalog')
  @Header('Cache-Control', 'no-store')
  list(@Param('catalog') catalog: string, @Query('q') q: string | undefined,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number) {
    return this.master.list(catalog, q, Math.max(1, Math.min(100_000, page)));
  }

  @Post('catalogs/:catalog')
  create(@Param('catalog') catalog: string, @Body() body: unknown, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    return this.master.save(catalog, body, { id: req.user!.sub, ip });
  }

  @Patch('catalogs/:catalog/:id')
  update(@Param('catalog') catalog: string, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown,
    @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    return this.master.save(catalog, body, { id: req.user!.sub, ip }, id);
  }

  @Post('practice/:id/sessions')
  publish(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    return this.master.publishSession(id, body, { id: req.user!.sub, ip });
  }

  @Post('units')
  createUnit(@Body() body: unknown, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    return this.master.saveUnit(body, { id: req.user!.sub, ip });
  }

  @Patch('units/:id')
  updateUnit(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    return this.master.saveUnit(body, { id: req.user!.sub, ip }, id);
  }

  @Post('staff')
  createStaff(@Body() body: unknown, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    return this.master.saveStaff(body, { id: req.user!.sub, ip });
  }

  @Patch('staff/:id')
  updateStaff(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    return this.master.saveStaff(body, { id: req.user!.sub, ip }, id);
  }

  @Post('accounts')
  createAccount(@Body() body: unknown, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    return this.master.saveAccount(body, { id: req.user!.sub, ip });
  }

  @Patch('accounts/:id')
  updateAccount(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    return this.master.saveAccount(body, { id: req.user!.sub, ip }, id);
  }
}

@Module({
  imports: [CoreModule, RegModule],
  controllers: [MasterController],
  providers: [MasterService],
})
export class MasterModule {}
