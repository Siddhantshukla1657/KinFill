/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect } from 'vitest';
import { isElementAlreadyFilled } from '../../src/content/scanner';
import { setElementValue } from '../../src/content/injector';

describe('Field Fill Guardrails (Multi-Passenger Non-Destructive Fill)', () => {
  it('correctly identifies filled vs empty inputs', () => {
    document.body.innerHTML = `
      <form id="booking">
        <input type="text" id="p1_name" value="Siddhant Shukla" />
        <input type="text" id="p2_name" value="" />
        <input type="text" id="p3_name" value="   " />
      </form>
    `;

    const p1 = document.getElementById('p1_name') as HTMLInputElement;
    const p2 = document.getElementById('p2_name') as HTMLInputElement;
    const p3 = document.getElementById('p3_name') as HTMLInputElement;

    expect(isElementAlreadyFilled(p1)).toBe(true);
    expect(isElementAlreadyFilled(p2)).toBe(false);
    expect(isElementAlreadyFilled(p3)).toBe(false);
  });

  it('correctly identifies filled vs empty select dropdowns', () => {
    document.body.innerHTML = `
      <form id="booking">
        <select id="sel_placeholder">
          <option value="">--Select Gender--</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
        </select>
        <select id="sel_filled">
          <option value="">--Select Gender--</option>
          <option value="Male" selected>Male</option>
          <option value="Female">Female</option>
        </select>
      </form>
    `;

    const selPlaceholder = document.getElementById('sel_placeholder') as HTMLSelectElement;
    const selFilled = document.getElementById('sel_filled') as HTMLSelectElement;

    expect(isElementAlreadyFilled(selPlaceholder)).toBe(false);
    expect(isElementAlreadyFilled(selFilled)).toBe(true);
  });

  it('correctly identifies checked vs unchecked radio button groups', () => {
    document.body.innerHTML = `
      <form id="booking">
        <!-- Passenger 1 Gender: Checked -->
        <input type="radio" name="p1_gender" id="p1_m" value="male" checked />
        <input type="radio" name="p1_gender" id="p1_f" value="female" />

        <!-- Passenger 2 Gender: Unchecked -->
        <input type="radio" name="p2_gender" id="p2_m" value="male" />
        <input type="radio" name="p2_gender" id="p2_f" value="female" />
      </form>
    `;

    const p1m = document.getElementById('p1_m') as HTMLInputElement;
    const p1f = document.getElementById('p1_f') as HTMLInputElement;
    const p2m = document.getElementById('p2_m') as HTMLInputElement;
    const p2f = document.getElementById('p2_f') as HTMLInputElement;

    // In P1's group, an option is checked -> already filled
    expect(isElementAlreadyFilled(p1m)).toBe(true);
    expect(isElementAlreadyFilled(p1f)).toBe(true);

    // In P2's group, nothing is checked -> not filled
    expect(isElementAlreadyFilled(p2m)).toBe(false);
    expect(isElementAlreadyFilled(p2f)).toBe(false);
  });

  it('preserves Passenger 1 data when Passenger 2 is added and filled', () => {
    document.body.innerHTML = `
      <form id="flight_booking">
        <!-- Passenger 1 (Already Filled) -->
        <input type="text" id="p1_name" value="Siddhant Shukla" />
        <input type="text" id="p1_age" value="26" />
        <select id="p1_gender">
          <option value="">Select</option>
          <option value="Male" selected>Male</option>
          <option value="Female">Female</option>
        </select>

        <!-- Passenger 2 (Newly Added, Empty) -->
        <input type="text" id="p2_name" value="" />
        <input type="text" id="p2_age" value="" />
        <select id="p2_gender">
          <option value="">Select</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
        </select>
      </form>
    `;

    const p1Name = document.getElementById('p1_name') as HTMLInputElement;
    const p1Age = document.getElementById('p1_age') as HTMLInputElement;
    const p1Gender = document.getElementById('p1_gender') as HTMLSelectElement;

    const p2Name = document.getElementById('p2_name') as HTMLInputElement;
    const p2Age = document.getElementById('p2_age') as HTMLInputElement;
    const p2Gender = document.getElementById('p2_gender') as HTMLSelectElement;

    // Simulate filling Passenger 2 (e.g. Pooja, 24, Female)
    const elementsToExamine = [p1Name, p1Age, p1Gender, p2Name, p2Age, p2Gender];
    const fillActions = [
      { element: p1Name, value: 'Pooja Shukla' },
      { element: p1Age, value: '24' },
      { element: p1Gender, value: 'Female' },
      { element: p2Name, value: 'Pooja Shukla' },
      { element: p2Age, value: '24' },
      { element: p2Gender, value: 'Female' },
    ];

    // Apply fill logic with isElementAlreadyFilled guard
    for (const action of fillActions) {
      if (!isElementAlreadyFilled(action.element)) {
        setElementValue(action.element, action.value);
      }
    }

    // Verify Passenger 1 was NOT modified
    expect(p1Name.value).toBe('Siddhant Shukla');
    expect(p1Age.value).toBe('26');
    expect(p1Gender.value).toBe('Male');

    // Verify Passenger 2 WAS filled
    expect(p2Name.value).toBe('Pooja Shukla');
    expect(p2Age.value).toBe('24');
    expect(p2Gender.value).toBe('Female');
  });
});
