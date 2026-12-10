import { atdCodes, getOffice, isAtdCode, offices } from '../domain/agents';
import type { ProfileInput } from '../domain/agents';
import { placeholder } from '../domain/catalogs';
import { SearchableSelect } from '../form/SearchableSelect';
import '../form/form.css';
import './account.css';

const officeOptions = offices.map(({ id, name }) => ({ id, label: name, exportValue: name }));

export function readProfileSelection(atdCode: string, officeId: string): ProfileInput | undefined {
  const office = getOffice(officeId);
  return office && isAtdCode(atdCode) ? { atdCode, officeId: office.id } : undefined;
}

type ProfileFieldsProps = {
  id: string;
  atdCode: string;
  officeId: string;
  disabled: boolean;
  onAtdCodeChange: (value: string) => void;
  onOfficeIdChange: (value: string) => void;
  invalidCode?: boolean;
  invalidOffice?: boolean;
  describedBy?: string;
};

export function ProfileFields({
  id, atdCode, officeId, disabled, onAtdCodeChange, onOfficeIdChange, invalidCode, invalidOffice, describedBy,
}: ProfileFieldsProps) {
  const officeLabelId = `${id}-office-label`;

  return (
    <fieldset className="account-fields" disabled={disabled}>
      <div className="form-field">
        <label className="form-label" htmlFor={`${id}-code`}>Código de ATD</label>
        <select
          id={`${id}-code`}
          className="form-input"
          value={atdCode}
          required
          aria-invalid={invalidCode || undefined}
          aria-describedby={invalidCode ? describedBy : undefined}
          onChange={(event) => onAtdCodeChange(event.currentTarget.value)}
        >
          <option value="" disabled>{placeholder}</option>
          {atdCodes.map((code) => <option key={code} value={code}>{code}</option>)}
        </select>
      </div>
      <div className="form-field">
        <label id={officeLabelId} className="form-label" htmlFor={`${id}-office`}>Oficina de Empleo</label>
        <SearchableSelect
          id={`${id}-office`}
          labelId={officeLabelId}
          options={officeOptions}
          value={officeId}
          onChange={onOfficeIdChange}
          required
          invalid={Boolean(invalidOffice)}
          describedBy={invalidOffice ? describedBy : undefined}
        />
      </div>
    </fieldset>
  );
}
export function ProfileConfirmationContext({ email, atdCode, office }: { email: string; atdCode: string; office: string }) {
  return (
    <dl>
      <div><dt>Correo electrónico</dt><dd>{email}</dd></div>
      <div><dt>Código de ATD</dt><dd>{atdCode}</dd></div>
      <div><dt>Oficina de Empleo</dt><dd>{office}</dd></div>
    </dl>
  );
}
