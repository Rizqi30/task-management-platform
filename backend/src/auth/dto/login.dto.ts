import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'alice@taskplatform.local' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'User123!' })
  @IsString()
  @IsNotEmpty()
  password: string;
}