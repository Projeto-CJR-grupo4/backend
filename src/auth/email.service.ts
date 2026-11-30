import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  enviarCodigo(email: string, code: string) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('O envio de e-mail ainda não foi configurado.');
    }

    this.logger.warn(`Código de recuperação de ${email}: ${code}`);
  }
}