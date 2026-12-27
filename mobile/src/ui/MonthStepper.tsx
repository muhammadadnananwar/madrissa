import React from 'react';
import { addMonths, fmtMonth } from '../lib/format';
import { IconButton, Row, styles as basics } from './basics';
import { Txt } from './Txt';

/** Goes through the months ("YYYY-MM") one at a time. */
export function MonthStepper({
  value,
  onChange,
  max,
}: {
  value: string;
  onChange: (month: string) => void;
  max?: string;
}) {
  return (
    <Row>
      <IconButton icon="left" label="Previous month" onPress={() => onChange(addMonths(value, -1))} />
      <Txt kind="heading" align="center" style={basics.grow}>
        {fmtMonth(value)}
      </Txt>
      <IconButton
        icon="right"
        label="Next month"
        disabled={!!max && value >= max}
        onPress={() => onChange(addMonths(value, 1))}
      />
    </Row>
  );
}
