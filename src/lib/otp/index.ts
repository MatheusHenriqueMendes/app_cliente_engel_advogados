import { EmailOtpProvider } from './email-provider';
import { MockOtpProvider } from './mock-provider';
import type { OtpProvider } from './provider';
import { WhatsAppOtpProvider } from './whatsapp-provider';

export * from './provider';

let instance: OtpProvider | null = null;

export function getOtpProvider(): OtpProvider {
  if (instance) return instance;
  const configured = (process.env.OTP_PROVIDER ?? 'mock').toLowerCase();
  instance =
    configured === 'whatsapp'
      ? new WhatsAppOtpProvider()
      : configured === 'email'
        ? new EmailOtpProvider()
        : new MockOtpProvider();
  return instance;
}
