/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect } from 'vitest';
import { setElementValue } from '../../src/content/injector';

describe('DOM Value Injector Engine', () => {
  it('correctly selects option when option value is single letter M or F', () => {
    document.body.innerHTML = `
      <select id="gender_select">
        <option value="">Select</option>
        <option value="M">M</option>
        <option value="F">F</option>
      </select>
    `;

    const selectEl = document.getElementById('gender_select') as HTMLSelectElement;
    const ok = setElementValue(selectEl, 'Male');

    expect(ok).toBe(true);
    expect(selectEl.selectedIndex).toBe(1);
    expect(selectEl.value).toBe('M');
  });

  it('correctly selects option when option text contains full name Male or Female', () => {
    document.body.innerHTML = `
      <select id="gender_select">
        <option value="">--Select Gender--</option>
        <option value="1">Male</option>
        <option value="2">Female</option>
      </select>
    `;

    const selectEl = document.getElementById('gender_select') as HTMLSelectElement;
    const ok = setElementValue(selectEl, 'Female');

    expect(ok).toBe(true);
    expect(selectEl.selectedIndex).toBe(2);
    expect(selectEl.value).toBe('2');
  });

  it('correctly checks matching radio button in a gender radio group', () => {
    document.body.innerHTML = `
      <div>
        <label for="rad_m">Male</label>
        <input type="radio" name="gender" id="rad_m" value="male" />
        <label for="rad_f">Female</label>
        <input type="radio" name="gender" id="rad_f" value="female" />
      </div>
    `;

    const maleRadio = document.getElementById('rad_m') as HTMLInputElement;
    const femaleRadio = document.getElementById('rad_f') as HTMLInputElement;

    // Simulate filling both through the loop with target 'Male'
    setElementValue(maleRadio, 'Male');
    setElementValue(femaleRadio, 'Male');

    expect(maleRadio.checked).toBe(true);
    expect(femaleRadio.checked).toBe(false);
  });

  it('correctly checks female radio button when value is Female', () => {
    document.body.innerHTML = `
      <div>
        <input type="radio" name="gender" id="rad_m" value="M" />
        <input type="radio" name="gender" id="rad_f" value="F" />
      </div>
    `;

    const maleRadio = document.getElementById('rad_m') as HTMLInputElement;
    const femaleRadio = document.getElementById('rad_f') as HTMLInputElement;

    setElementValue(maleRadio, 'Female');
    setElementValue(femaleRadio, 'Female');

    expect(maleRadio.checked).toBe(false);
    expect(femaleRadio.checked).toBe(true);
  });
});
