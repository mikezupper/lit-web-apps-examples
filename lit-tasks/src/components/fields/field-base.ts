/**
 * Shared base for form-associated custom elements (FACE). Implements the
 * ElementInternals contract from the lit-web-apps skill (forms.md):
 * `static formAssociated`, `setFormValue`, `setValidity`, and the
 * formReset/formDisabled/formStateRestore callbacks. No form library.
 */
import { LitElement } from 'lit';
import { property, state } from 'lit/decorators.js';

export abstract class FieldBase extends LitElement {
  static formAssociated = true;
  static shadowRootOptions = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
  };

  protected readonly internals = this.attachInternals();

  @property() name = '';
  @property() label = '';
  @property() value = '';

  /** Driven by the form owner (fieldset/attribute) via formDisabledCallback. */
  @state() protected formDisabled = false;

  /** The inner native control — used as the validation popup anchor. */
  protected get control(): HTMLElement | undefined {
    return (
      this.renderRoot?.querySelector<HTMLElement>('input, textarea, select') ??
      undefined
    );
  }

  /** Subclasses report their constraint state. Default: always valid. */
  protected fieldValidity(): { flags: ValidityStateFlags; message: string } {
    return { flags: {}, message: '' };
  }

  protected syncFormValue(): void {
    this.internals.setFormValue(this.value);
    const { flags, message } = this.fieldValidity();
    this.internals.setValidity(flags, message, this.control);
  }

  override willUpdate(): void {
    // Cheap enough to run every update; keeps form value + validity in
    // lockstep with reactive properties no matter which one changed.
    this.syncFormValue();
  }

  protected override firstUpdated(): void {
    // Re-run once the inner control exists so the native validation popup
    // has a real anchor element.
    this.syncFormValue();
  }

  formResetCallback(): void {
    this.value = '';
  }

  formDisabledCallback(disabled: boolean): void {
    this.formDisabled = disabled;
  }

  formStateRestoreCallback(state: unknown): void {
    if (typeof state === 'string') this.value = state;
  }
}
