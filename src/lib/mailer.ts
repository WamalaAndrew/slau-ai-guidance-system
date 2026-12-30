export interface EmailDispatchPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailDispatchResult {
  deliveryStatus: 'sent' | 'queued_in_app' | 'failed';
  provider: 'resend' | 'in_app_fallback';
  detail: string;
}

export async function sendTransactionalEmail(
  payload: EmailDispatchPayload,
): Promise<EmailDispatchResult> {
  const to = payload.to.trim();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return {
      deliveryStatus: 'failed',
      provider: 'in_app_fallback',
      detail: 'Invalid recipient email address.',
    };
  }

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const mailFrom =
    (process.env.MAIL_FROM || '').trim() || 'SLAU Career Directorate <onboarding@resend.dev>';

  if (!resendKey) {
    return {
      deliveryStatus: 'queued_in_app',
      provider: 'in_app_fallback',
      detail:
        'Recorded in student notification inbox (configure RESEND_API_KEY in Secrets for live SMTP/email delivery).',
    };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: mailFrom,
        to: [to],
        subject: payload.subject,
        text: payload.text,
        ...(payload.html ? { html: payload.html } : {}),
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.error('Resend API rejected email dispatch:', response.status, errText);
      return {
        deliveryStatus: 'failed',
        provider: 'resend',
        detail: `Resend HTTP ${response.status}`,
      };
    }

    return {
      deliveryStatus: 'sent',
      provider: 'resend',
      detail: 'Email dispatched via Resend.',
    };
  } catch (err: any) {
    console.error('Transactional email dispatch error:', err);
    return {
      deliveryStatus: 'failed',
      provider: 'resend',
      detail: err?.message || 'Network failure sending email.',
    };
  }
}
