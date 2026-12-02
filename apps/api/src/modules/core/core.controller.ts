import { Body, Controller, Get, Headers, Ip, Post } from '@nestjs/common';
import { IsString, MinLength } from 'class-validator';
import { CoreService } from './core.service';

class LoginDto {
  @IsString()
  @MinLength(1)
  username!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}

@Controller('core')
export class CoreController {
  constructor(private readonly coreService: CoreService) {}

  @Get('health')
  health() {
    return this.coreService.getHealth();
  }

  @Post('auth/login')
  login(
    @Body() dto: LoginDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.coreService.login(dto.username, dto.password, ip, userAgent);
  }

  @Get('units')
  units() {
    return this.coreService.listClinicUnits();
  }
}
