'use client';

import { useEffect, useState, type ReactNode } from 'react';
import {
  MAX_CONTACTS,
  normalizeIndianPhone,
  type FamilyDto,
  type FamilyInputRaw,
} from '@/lib/schemas/family';
import { useApp } from '@/components/providers/AppProvider';
import { LanguagePicker } from '@/components/onboarding/Onboarding';
import { Button } from '@/components/ui/Button';

interface Row {
  name: string;
  relation: string;
  phone: string;
}

const NAME_RE = /^[\p{L}\p{M}\s.'-]{1,60}$/u;
const emptyRow = (): Row => ({ name: '', relation: 'beta', phone: '' });

function rowsFrom(f: FamilyDto): Row[] {
  return f.contacts.length
    ? f.contacts.map((c) => ({
        name: c.name,
        relation: c.relation || 'other',
        phone: c.phone.replace(/^\+91/, ''),
      }))
    : [emptyRow()];
}

/** Name, language and up to 3 contacts with inline validation (S7, FR-70). */
export function FamilyForm({
  family,
  onSave,
}: {
  family: FamilyDto;
  onSave: (input: FamilyInputRaw) => Promise<'synced' | 'local'>;
}): ReactNode {
  const { s, lang } = useApp();
  const [name, setName] = useState(family.profile?.name ?? '');
  const [rows, setRows] = useState<Row[]>(() => rowsFrom(family));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'idle' | 'saving' | 'synced' | 'local' | 'error'>('idle');

  useEffect(() => {
    setName(family.profile?.name ?? '');
    setRows(rowsFrom(family));
  }, [family]);

  const update = (i: number, patch: Partial<Row>): void => {
    setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)));
    setStatus('idle');
  };

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (name.trim() && !NAME_RE.test(name.trim())) e.name = s.invalidName;
    rows.forEach((r, i) => {
      const blank = !r.name.trim() && !r.phone.trim();
      if (blank) return;
      if (!NAME_RE.test(r.name.trim())) e[`n${i}`] = s.invalidName;
      if (!normalizeIndianPhone(r.phone)) e[`p${i}`] = s.invalidPhone;
    });
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (): Promise<void> => {
    if (!validate()) return;
    setStatus('saving');
    const contacts = rows
      .filter((r) => r.name.trim() || r.phone.trim())
      .map((r) => ({ name: r.name.trim(), relation: r.relation, phone: r.phone }));
    try {
      setStatus(await onSave({ profile: { name: name.trim(), language: lang }, contacts }));
    } catch {
      setStatus('error');
    }
  };

  const inputCls =
    'min-h-[3rem] w-full rounded-xl border-2 border-line-strong bg-black px-4 text-lg text-white placeholder:text-ink-faint focus:border-brand-300';

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="fam-name" className="text-lg font-semibold">
          {s.yourName}
        </label>
        <input
          id="fam-name"
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 60))}
          placeholder={s.yourNamePlaceholder}
          autoComplete="given-name"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? 'fam-name-err' : undefined}
          className={inputCls}
        />
        {errors.name ? (
          <p id="fam-name-err" className="text-base text-high">
            {errors.name}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-lg font-semibold">{s.languageLabel}</span>
        <LanguagePicker compact />
      </div>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-lg font-semibold">{s.contactsTitle}</legend>
        {rows.map((r, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
            <div className="flex flex-col gap-1">
              <label htmlFor={`c-name-${i}`} className="text-base text-ink-muted">
                {s.contactName}
              </label>
              <input
                id={`c-name-${i}`}
                value={r.name}
                onChange={(e) => update(i, { name: e.target.value.slice(0, 60) })}
                autoComplete="off"
                aria-invalid={Boolean(errors[`n${i}`])}
                aria-describedby={errors[`n${i}`] ? `c-name-err-${i}` : undefined}
                className={inputCls}
              />
              {errors[`n${i}`] ? (
                <p id={`c-name-err-${i}`} className="text-base text-high">
                  {errors[`n${i}`]}
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={`c-rel-${i}`} className="text-base text-ink-muted">
                {s.contactRelation}
              </label>
              <select
                id={`c-rel-${i}`}
                value={r.relation}
                onChange={(e) => update(i, { relation: e.target.value })}
                className={inputCls}
              >
                {s.relations.map((rel, k) => (
                  <option key={rel} value={rel}>
                    {s.relationLabels[k]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={`c-phone-${i}`} className="text-base text-ink-muted">
                {s.contactPhone}
              </label>
              <div className="flex items-stretch gap-2">
                <span
                  className="grid min-w-[3.4rem] place-items-center rounded-xl border-2 border-line bg-surface-2 text-lg"
                  aria-hidden="true"
                >
                  +91
                </span>
                <input
                  id={`c-phone-${i}`}
                  value={r.phone}
                  onChange={(e) =>
                    update(i, { phone: e.target.value.replace(/[^\d\s+-]/g, '').slice(0, 16) })
                  }
                  inputMode="tel"
                  autoComplete="off"
                  placeholder="98123 45678"
                  aria-invalid={Boolean(errors[`p${i}`])}
                  aria-describedby={errors[`p${i}`] ? `c-phone-err-${i}` : undefined}
                  className={inputCls}
                />
              </div>
              {errors[`p${i}`] ? (
                <p id={`c-phone-err-${i}`} className="text-base text-high">
                  {errors[`p${i}`]}
                </p>
              ) : null}
            </div>
            {rows.length > 1 ? (
              <Button
                variant="ghost"
                icon="trash"
                onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
              >
                {s.removeContact}
              </Button>
            ) : null}
          </div>
        ))}
        {rows.length < MAX_CONTACTS ? (
          <Button variant="outline" icon="plus" onClick={() => setRows((rs) => [...rs, emptyRow()])}>
            {s.addContact}
          </Button>
        ) : null}
      </fieldset>

      <Button type="submit" variant="primary" size="lg" icon="check" disabled={status === 'saving'}>
        {status === 'saving' ? s.saving : s.save}
      </Button>
      <p
        role="status"
        aria-live="polite"
        className="min-h-[1.5rem] text-center text-lg font-semibold text-low"
      >
        {status === 'synced' ? s.saved : status === 'local' ? s.savedLocal : ''}
        {status === 'error' ? <span className="text-high">{s.errorGeneric}</span> : null}
      </p>
    </form>
  );
}
