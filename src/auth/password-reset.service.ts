import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from './email.service';
import { ResetPasswordDto } from './dto/reset-password.dto';

const VALIDADE_MS = 15 * 60 * 1000;
const ESPERA_MS = 60 * 1000;

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {}

  forgotPassword(email: string) {
    this.gerarEEnviarCodigo(email).catch((erro) =>
      this.logger.error('Erro ao enviar o código de recuperação', erro),
    );

    return { message: 'Se o e-mail estiver cadastrado, você receberá um código.' };
  }

  private async gerarEEnviarCodigo(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;

    const recente = await this.prisma.passwordReset.findFirst({
      where: {
        userId: user.id,
        used: false,
        createdAt: { gt: new Date(Date.now() - ESPERA_MS) },
      },
    });
    if (recente) return;

    const code = randomBytes(4).toString('hex').toUpperCase();
    const codeHash = await bcrypt.hash(code, 10);

    await this.prisma.$transaction([
      this.prisma.passwordReset.updateMany({
        where: { userId: user.id, used: false },
        data: { used: true },
      }),
      this.prisma.passwordReset.create({
        data: {
          userId: user.id,
          code: codeHash,
          expiresAt: new Date(Date.now() + VALIDADE_MS),
        },
      }),
    ]);

    this.emailService.enviarCodigo(user.email, code)
  }

  async resetPassword(dto: ResetPasswordDto) {
    const reset = await this.prisma.passwordReset.findFirst({
      where: {
        user: { email: dto.email },
        used: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!reset || !(await bcrypt.compare(dto.code.toUpperCase(), reset.code))) {
      throw new BadRequestException('Código inválido ou expirado.');
    }

    const novoHash = await bcrypt.hash(dto.newPassword, 10);

    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.passwordReset.updateMany({
        where: { id: reset.id, used: false },
        data: { used: true },
      });
      if (count === 0) throw new BadRequestException('Código inválido ou expirado.');

      await tx.user.update({
        where: { id: reset.userId },
        data: { password_hash: novoHash },
      });
    });

    return { message: 'Senha redefinida com sucesso.' };
  }
}