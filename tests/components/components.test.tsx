// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { VerdictCard } from '@/components/talk/VerdictCard';
import { MicButton } from '@/components/talk/MicButton';
import { ConfirmButtons } from '@/components/talk/ConfirmButtons';
import { FamilyForm } from '@/components/family/FamilyForm';
import { AppProvider } from '@/components/providers/AppProvider';
import { PATTERNS } from '@/lib/scam/patterns';
import { t } from '@/lib/i18n/strings';
import type { Verdict } from '@/lib/schemas/analyze';
import type { Risk } from '@/lib/schemas/common';

afterEach(() => cleanup());

const s = t('hinglish');
const verdict = (risk: Risk): Verdict => ({
  pattern: 'digital_arrest',
  patternLabel: PATTERNS.digital_arrest.label,
  risk,
  verdictText: 'Police kabhi video call par arrest nahi karti.',
  oneAction: 'Phone kaat dijiye',
  alreadyPaid: false,
  amount: null,
  paymentMethod: null,
  callerClaim: null,
  callerContact: null,
  summary: '',
  confidence: 0.9,
});

const wrap = (ui: ReactNode): ReturnType<typeof render> =>
  render(
    <AppProvider initialLang="hinglish" initialConsent>
      {ui}
    </AppProvider>,
  );

describe('VerdictCard', () => {
  it.each<[Risk, string]>([
    ['high', 'KHATRA'],
    ['medium', 'SAAVDHAAN'],
    ['low', 'THEEK LAGTA HAI'],
  ])('%s shows the risk word (colour is not the only signal)', (risk, word) => {
    render(<VerdictCard verdict={verdict(risk)} lang="hinglish" s={s} />);
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading.textContent).toContain(word);
    expect(heading.textContent).toContain('Digital arrest dhokha');
    expect(screen.getByText('Phone kaat dijiye')).toBeTruthy();
    expect(screen.getByText('1930')).toBeTruthy();
  });

  it('moves focus to the verdict heading', () => {
    render(<VerdictCard verdict={verdict('high')} lang="hinglish" s={s} />);
    expect(document.activeElement?.id).toBe('verdict-heading');
  });
});

describe('MicButton', () => {
  it('has an accessible name in every state and is disabled while busy', () => {
    const { rerender } = render(
      <MicButton visual="idle" label="Bataiye, kya hua?" onClick={() => undefined} />,
    );
    expect(screen.getByRole('button', { name: 'Bataiye, kya hua?' })).toBeTruthy();
    rerender(<MicButton visual="recording" label="Bas, rokiye" onClick={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Bas, rokiye' }).getAttribute('aria-pressed')).toBe('true');
    rerender(<MicButton visual="busy" label="Sun rahe hain…" onClick={() => undefined} />);
    expect((screen.getByRole('button', { name: 'Sun rahe hain…' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('ConfirmButtons', () => {
  it('fires yes / no', () => {
    const yes = vi.fn();
    const no = vi.fn();
    render(
      <ConfirmButtons yesLabel={s.confirmYes} noLabel={s.confirmNo} hint={s.orSpeak} onYes={yes} onNo={no} />,
    );
    fireEvent.click(screen.getByRole('button', { name: s.confirmYes }));
    fireEvent.click(screen.getByRole('button', { name: s.confirmNo }));
    expect(yes).toHaveBeenCalledOnce();
    expect(no).toHaveBeenCalledOnce();
  });
});

describe('FamilyForm', () => {
  it('shows an inline error for an invalid number and blocks save', async () => {
    const onSave = vi.fn(async () => 'synced' as const);
    wrap(<FamilyForm family={{ profile: null, contacts: [] }} onSave={onSave} />);
    fireEvent.change(screen.getByLabelText(s.contactName), { target: { value: 'Rohit' } });
    fireEvent.change(screen.getByLabelText(s.contactPhone), { target: { value: '12345' } });
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(await screen.findByText(s.invalidPhone)).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves a valid contact', async () => {
    const onSave = vi.fn(async () => 'synced' as const);
    wrap(<FamilyForm family={{ profile: null, contacts: [] }} onSave={onSave} />);
    fireEvent.change(screen.getByLabelText(s.contactName), { target: { value: 'Rohit' } });
    fireEvent.change(screen.getByLabelText(s.contactPhone), { target: { value: '98123 45678' } });
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(await screen.findByText(s.saved)).toBeTruthy();
    expect(onSave).toHaveBeenCalledWith({
      profile: { name: '', language: 'hinglish' },
      contacts: [{ name: 'Rohit', relation: 'beta', phone: '98123 45678' }],
    });
  });
});
