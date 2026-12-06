import { useId, useRef, useState, type DragEvent } from 'react';
import { AlertTriangle, CloudUpload, FileSpreadsheet, ScanSearch, X } from 'lucide-react';
import {
  Button,
  Card,
  Select,
  interpolate,
  localeTag,
  useLocale,
} from '@servexa/shared';
import type { ImportRejection } from '../types';
import { ACCEPTED_EXTENSIONS, MAX_FILE_BYTES, formatFileSize } from '../utils';

type ColumnKey =
  | 'coverage'
  | 'reference'
  | 'customerName'
  | 'phone'
  | 'address'
  | 'governorate'
  | 'startsAt'
  | 'endsAt'
  | 'model'
  | 'warrantyTerm'
  | 'notes'
  | 'customerCode'
  | 'serialNumber';

/** The sheet's columns in the file's order, and how each is used. */
const COLUMNS: ReadonlyArray<{ key: ColumnKey; field: string; use: 'required' | 'optional' | 'ignored' }> = [
  { key: 'coverage', field: 'coverage', use: 'required' },
  { key: 'reference', field: 'reference', use: 'required' },
  { key: 'customerName', field: 'customer_name', use: 'required' },
  { key: 'phone', field: 'phone', use: 'optional' },
  { key: 'address', field: 'address', use: 'optional' },
  { key: 'governorate', field: 'governorate', use: 'optional' },
  { key: 'startsAt', field: 'starts_at', use: 'required' },
  { key: 'endsAt', field: 'ends_at', use: 'required' },
  { key: 'model', field: 'model', use: 'optional' },
  { key: 'warrantyTerm', field: 'warranty_term', use: 'ignored' },
  { key: 'notes', field: 'notes', use: 'optional' },
  { key: 'customerCode', field: 'customer_code', use: 'optional' },
  { key: 'serialNumber', field: 'serial_number', use: 'required' },
];

export interface UploadStepProps {
  month: string;
  onMonthChange: (month: string) => void;
  file: File | null;
  onFileChange: (file: File | null) => void;
  analyzing: boolean;
  error: string | null;
  rejection: ImportRejection;
  onAnalyze: () => void;
}

export function UploadStep({
  month,
  onMonthChange,
  file,
  onFileChange,
  analyzing,
  error,
  rejection,
  onAnalyze,
}: UploadStepProps) {
  const { locale, t } = useLocale();
  const tu = t.portal.imports.upload;
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const [dragging, setDragging] = useState<boolean>(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [thisYear] = useState<number>(() => new Date().getFullYear());

  const [year, monthNumber] = month.split('-').map(Number);
  const monthNames = Array.from({ length: 12 }, (_, index) =>
    new Intl.DateTimeFormat(localeTag(locale), { month: 'long' }).format(new Date(2026, index, 1)),
  );
  const years = Array.from({ length: 5 }, (_, index) => thisYear - 3 + index);

  const accept = (candidate: File | undefined) => {
    if (!candidate) {
      return;
    }
    const extension = candidate.name.split('.').pop()?.toLowerCase() ?? '';
    if (!(ACCEPTED_EXTENSIONS as readonly string[]).includes(extension)) {
      setFileError(tu.wrongType);
      return;
    }
    if (candidate.size > MAX_FILE_BYTES) {
      setFileError(tu.tooLarge);
      return;
    }
    setFileError(null);
    onFileChange(candidate);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    accept(event.dataTransfer.files[0]);
  };

  const setMonth = (nextYear: number, nextMonth: number) =>
    onMonthChange(`${nextYear}-${String(nextMonth).padStart(2, '0')}`);

  return (
    <div className="portal-import-upload">
      <Card className="portal-import-upload__main">
        <h2 className="portal-import-section-title">{tu.title}</h2>

        <fieldset className="portal-import-month">
          <legend className="ui-field__label">{tu.month}</legend>
          <div className="portal-import-month__selects">
            <Select
              aria-label={tu.monthName}
              value={String(monthNumber)}
              onChange={(event) => setMonth(year, Number(event.target.value))}
            >
              {monthNames.map((name, index) => (
                <option key={name} value={String(index + 1)}>
                  {name}
                </option>
              ))}
            </Select>
            <Select
              aria-label={tu.year}
              value={String(year)}
              onChange={(event) => setMonth(Number(event.target.value), monthNumber)}
            >
              {years.map((value) => (
                <option key={value} value={String(value)}>
                  {new Intl.NumberFormat(localeTag(locale), { useGrouping: false }).format(value)}
                </option>
              ))}
            </Select>
          </div>
          <p className="portal-import-hint">{tu.monthHint}</p>
        </fieldset>

        <div
          className={`portal-import-drop ${dragging ? 'portal-import-drop--active' : ''} ${file ? 'portal-import-drop--filled' : ''}`.trim()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          {file ? (
            <div className="portal-import-drop__file">
              <FileSpreadsheet size={28} strokeWidth={1.5} aria-hidden="true" />
              <span className="portal-import-drop__name" dir="auto">
                {interpolate(tu.selected, { name: file.name, size: formatFileSize(file.size, locale) })}
              </span>
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                icon={<X size={16} strokeWidth={1.75} aria-hidden="true" />}
                onClick={() => onFileChange(null)}
                aria-label={tu.remove}
                disabled={analyzing}
              />
            </div>
          ) : (
            <>
              <CloudUpload size={36} strokeWidth={1.5} aria-hidden="true" />
              <p className="portal-import-drop__title">{tu.drop}</p>
              <span className="portal-import-drop__or">{tu.or}</span>
              <Button type="button" variant="secondary" onClick={() => inputRef.current?.click()}>
                {tu.browse}
              </Button>
            </>
          )}
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="portal-import-drop__input"
            aria-describedby={hintId}
            tabIndex={-1}
            onChange={(event) => {
              accept(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </div>
        <p id={hintId} className="portal-import-hint">
          {tu.formats}
          <br />
          {tu.limits}
        </p>

        {fileError || error ? (
          <div className="portal-alert portal-alert--error" role="alert">
            <AlertTriangle size={20} strokeWidth={1.75} aria-hidden="true" />
            <div>
              <p className="portal-import-alert__text">{fileError ?? error}</p>
              {!fileError && rejection.unknown_columns && rejection.unknown_columns.length > 0 ? (
                <p className="portal-import-alert__text">
                  {t.portal.imports.preview.unknownColumns} {rejection.unknown_columns.join(t.portal.imports.listSeparator)}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="portal-import-upload__actions">
          <p className="portal-import-hint">{tu.nothingWritten}</p>
          <Button
            type="button"
            onClick={onAnalyze}
            disabled={!file}
            loading={analyzing}
            icon={<ScanSearch size={18} strokeWidth={1.75} />}
          >
            {tu.analyze}
          </Button>
        </div>
      </Card>

      <Card className="portal-import-columns">
        <h2 className="portal-import-section-title">{tu.columnsTitle}</h2>
        <p className="portal-import-hint">{tu.columnsHint}</p>
        <ul className="portal-import-columns__list">
          {COLUMNS.map((column) => {
            const missing = rejection.missing_fields?.includes(column.field) ?? false;
            return (
              <li
                key={column.key}
                className={`portal-import-columns__item ${missing ? 'portal-import-columns__item--missing' : ''}`.trim()}
              >
                <span dir="auto">{tu.columns[column.key]}</span>
                <span className={`portal-import-use portal-import-use--${column.use}`}>{tu[column.use]}</span>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
