import { Injectable, Logger } from '@nestjs/common';
import { getApiEnv } from '../common/env.js';

export interface OutboundEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);

  /** Dispatches verification links using Resend when configured, or logs safely in local/dev. */
  async sendEmailVerification(email: string, token: string): Promise<void> {
    const env = getApiEnv();
    const verifyUrl = `${env.webUrl}/verify-email?token=${encodeURIComponent(token)}`;
    await this.send({
      to: email,
      subject: 'Verify your CV Builder email',
      text: `Verify your email address by visiting: ${verifyUrl}`,
      html: `<p>Verify your email address by clicking <a href="${verifyUrl}">this link</a>.</p>`,
    });
  }

  /** Dispatches password reset links using Resend when configured, or logs safely in local/dev. */
  async sendPasswordReset(email: string, token: string): Promise<void> {
    const env = getApiEnv();
    const resetUrl = `${env.webUrl}/reset-password?token=${encodeURIComponent(token)}`;
    await this.send({
      to: email,
      subject: 'Reset your CV Builder password',
      text: `Reset your password by visiting: ${resetUrl}`,
      html: `<p>Reset your password by clicking <a href="${resetUrl}">this link</a>. This link expires in 1 hour.</p>`,
    });
  }

  async send(mail: OutboundEmail): Promise<void> {
    const env = getApiEnv();
    if (!env.emailApiKey) {
      this.logger.log(`[DEV MAILER] to=${mail.to} subject="${mail.subject}" body="${mail.text}"`);
      return;
    }

    if (env.emailProvider === 'resend') {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.emailApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: env.emailFrom,
          to: [mail.to],
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
        }),
      });
      if (!response.ok) {
        const body = await response.text().catch(() => '');
        this.logger.error(`Resend email failed (${response.status}): ${body}`);
      }
      return;
    }

    this.logger.warn(`Unsupported EMAIL_PROVIDER="${env.emailProvider}"; email logged only.`);
    this.logger.log(`[MAIL FALLBACK] to=${mail.to} subject="${mail.subject}"`);
  }
}
