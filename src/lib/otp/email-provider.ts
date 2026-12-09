import { createTransport, type Transporter } from 'nodemailer';

import { BRAND } from '@/config/brand';
import { maskEmail } from '@/lib/mask';
import type { OtpDelivery, OtpProvider, OtpSendRequest } from './provider';

/**
 * Envio do código de acesso por e-mail (SMTP).
 *
 * O texto segue as diretrizes de comunicação da Engel: sem ponto de
 * exclamação, sem "rápido", "fácil" ou "conte com a gente", e sem nenhuma
 * informação do processo — o e-mail carrega apenas o código.
 */
export class EmailOtpProvider implements OtpProvider {
  readonly name = 'email';
  private transporter: Transporter | null = null;

  async send(request: OtpSendRequest): Promise<OtpDelivery> {
    if (!request.email) throw new Error('Contato sem e-mail cadastrado.');

    const minutos = Math.round(Number(process.env.OTP_TTL_SECONDS ?? 300) / 60);
    const saudacao = request.firstName ? `Olá, ${request.firstName}.` : 'Olá.';

    await this.transport().sendMail({
      from: process.env.SMTP_FROM ?? BRAND.contact.email,
      to: request.email,
      subject: `Seu código de acesso ao painel: ${request.code}`,
      text: [
        saudacao,
        '',
        `Seu código de acesso ao painel da ${BRAND.name} é ${request.code}.`,
        `O código vale por ${minutos} minutos e serve para um único acesso.`,
        '',
        'Se não foi você quem pediu este código, ignore este e-mail e fale com a nossa equipe.',
        `${BRAND.contact.phone} | ${BRAND.contact.email}`,
      ].join('\n'),
      html: this.html(saudacao, request.code, minutos),
    });

    return { channel: 'email', maskedTarget: maskEmail(request.email) ?? 'e-mail cadastrado' };
  }

  private transport(): Transporter {
    if (this.transporter) return this.transporter;

    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASSWORD;
    if (!host || !user || !pass) {
      throw new Error('SMTP não configurado: defina SMTP_HOST, SMTP_USER e SMTP_PASSWORD.');
    }

    const port = Number(process.env.SMTP_PORT ?? 587);
    this.transporter = createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
    return this.transporter;
  }

  /** E-mail em HTML nas cores da marca, com o código em destaque. */
  private html(saudacao: string, code: string, minutos: number): string {
    return `<!doctype html>
<html lang="pt-BR"><body style="margin:0;padding:32px 16px;background:#050C19;font-family:Inter,Arial,sans-serif;color:#EFEFEF">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="100%" style="max-width:440px" cellpadding="0" cellspacing="0">
      <tr><td style="padding-bottom:24px;font-size:20px;letter-spacing:.08em">ENGEL
        <span style="display:block;font-size:9px;letter-spacing:.34em;color:rgba(239,239,239,.6);padding-top:4px">ADVOGADOS</span>
      </td></tr>
      <tr><td style="background:#0C1528;border:1px solid rgba(239,239,239,.12);border-radius:16px;padding:28px">
        <p style="margin:0 0 16px;font-size:15px;line-height:1.6">${saudacao}</p>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:rgba(239,239,239,.8)">
          Use o código abaixo para entrar no painel e acompanhar o seu caso.
        </p>
        <p style="margin:0 0 20px;font-size:32px;letter-spacing:.32em;color:#4343FF;font-weight:600">${code}</p>
        <p style="margin:0;font-size:13px;line-height:1.6;color:rgba(239,239,239,.55)">
          O código vale por ${minutos} minutos e serve para um único acesso.
          Se não foi você quem pediu, ignore este e-mail e fale com a nossa equipe.
        </p>
      </td></tr>
      <tr><td style="padding-top:20px;font-size:12px;line-height:1.6;color:rgba(239,239,239,.45)">
        ${BRAND.contact.phone} &nbsp;|&nbsp; ${BRAND.contact.email}
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;
  }
}
