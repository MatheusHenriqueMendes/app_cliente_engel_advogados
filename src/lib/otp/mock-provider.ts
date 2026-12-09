import { maskEmail, maskPhone } from '@/lib/mask';
import type { OtpDelivery, OtpProvider, OtpSendRequest } from './provider';

/**
 * Provider de desenvolvimento. Não envia nada: registra o código no console do
 * servidor para que a equipe consiga testar o fluxo completo.
 */
export class MockOtpProvider implements OtpProvider {
  readonly name = 'mock';

  async send(request: OtpSendRequest): Promise<OtpDelivery> {
    // Espelha a produção, onde o canal definido pela Engel é o e-mail.
    const channel = request.email ? 'email' : 'whatsapp';
    const maskedTarget =
      (channel === 'email' ? maskEmail(request.email) : maskPhone(request.phone)) ??
      'canal cadastrado';

    // eslint-disable-next-line no-console
    console.info(
      `[OTP mock] código ${request.code} destinado a ${maskedTarget} pelo canal ${channel}`,
    );

    return { channel, maskedTarget };
  }
}
