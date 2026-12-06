interface CoverageProps {
  coverage: {
    coverage_type: string;
    coverage_type_label: string;
    certificate_number?: string | null;
  };
}

/**
 * The coverage type, with a certificate's number beside it in a quieter
 * voice: two pieces of information, not one string joined by a separator.
 */
export function Coverage({ coverage }: CoverageProps) {
  const number = coverage.coverage_type === 'certificate' ? coverage.certificate_number : null;
  return (
    <span className="portal-coverage">
      <span>{coverage.coverage_type_label}</span>
      {number ? (
        <bdi className="portal-coverage__number" dir="ltr">
          {number}
        </bdi>
      ) : null}
    </span>
  );
}
