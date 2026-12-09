import { maskPhone } from '@/lib/mask';
import type { OtpDelivery, OtpProvider, OtpSendRequest } from './provider';

/**
 * WhatsApp Cloud API (Meta direta), no mesmo padrão das réguas já em operação.
 * Usa template aprovado com um parâmetro: o código.
 */
export class WhatsAppOtpProvider implements OtpProvider {
  readonly name = 'whatsapp';

  async send(request: OtpSendRequest): Promise<OtpDelivery> {
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const token = process.env.WHATSAPP_ACCESS_TOKEN;
    const template = process.env.WHATSAPP_TEMPLATE_NAME ?? 'codigo_acesso_painel';

    if (!phoneNumberId || !token) {
      throw new Error('Credenciais do WhatsApp ausentes.');
    }
    if (!request.phone) {
      throw new Error('Contato sem telefone cadastrado.');
    }

    const to = request.phone.replace(/\D+/g, '');
    const response = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: template,
          language: { code: 'pt_BR' },
          components: [
            { type: 'body', parameters: [{ type: 'text', text: request.code }] },
            {
              type: 'button',
              sub_type: 'url',
              index: '0',
              parameters: [{ type: 'text', text: request.code }],
            },
          ],
        },
      }),
    });

    if (!response.ok) {
      // O corpo do erro pode conter o número; não registramos a resposta crua.
      throw new Error(`Falha no envio pelo WhatsApp (HTTP ${response.status}).`);
    }

    return { channel: 'whatsapp', maskedTarget: maskPhone(request.phone) ?? 'WhatsApp cadastrado' };
  }
}
