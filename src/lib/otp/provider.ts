/**
 * Adapter de envio do código de verificação.
 * O painel não depende do canal: troca-se o provider sem tocar na rota.
 */

export type OtpChannel = 'whatsapp' | 'email';

export interface OtpDelivery {
  channel: OtpChannel;
  /** Destino já mascarado, pronto para exibição. */
  maskedTarget: string;
}

export interface OtpSendRequest {
  code: string;
  phone: string | null;
  email: string | null;
  firstName: string;
}

export interface OtpProvider {
  readonly name: string;
  send(request: OtpSendRequest): Promise<OtpDelivery>;
}
