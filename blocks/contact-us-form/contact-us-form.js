// Key order is the authoring contract: it must match the field order in _contact-us-form.json.
const DEFAULTS = {
  title: 'Contact us',
  nameLabel: 'Name',
  emailLabel: 'Email',
  phoneLabel: 'Phone',
  submitLabel: 'Submit',
  thankYouMessage: 'Thank you. We have received your data submitted through form.',
  nameError: 'Please enter your name.',
  emailError: 'Please enter a valid email address.',
  phoneError: 'Please enter a valid phone number.',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_PATTERN = /^\+?[\d\s().-]+$/;
const PHONE_MIN_DIGITS = 7;
const PHONE_MAX_DIGITS = 15;

let instanceCount = 0;

export function validateName(value) {
  return value.trim().length > 0;
}

export function validateEmail(value) {
  return EMAIL_PATTERN.test(value.trim());
}

export function validatePhone(value) {
  const trimmed = value.trim();
  if (!PHONE_CHARS_PATTERN.test(trimmed)) return false;
  const digitCount = trimmed.replace(/\D/g, '').length;
  return digitCount >= PHONE_MIN_DIGITS && digitCount <= PHONE_MAX_DIGITS;
}

const FIELDS = [
  {
    key: 'name', type: 'text', autocomplete: 'name', validate: validateName,
  },
  {
    key: 'email', type: 'email', autocomplete: 'email', validate: validateEmail,
  },
  {
    key: 'phone', type: 'tel', autocomplete: 'tel', validate: validatePhone,
  },
];

function readConfig(block) {
  const rows = [...block.children];
  return Object.fromEntries(
    Object.keys(DEFAULTS).map((key, index) => [
      key,
      rows[index]?.textContent.trim() || DEFAULTS[key],
    ]),
  );
}

function setError(input, errorEl, message) {
  errorEl.textContent = message;
  errorEl.hidden = !message;
  if (message) {
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', errorEl.id);
  } else {
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
  }
}

function buildField(field, config, uid) {
  const id = `${uid}-${field.key}`;

  const wrapper = document.createElement('div');
  wrapper.className = 'contact-us-form-field';

  const label = document.createElement('label');
  label.htmlFor = id;
  label.textContent = config[`${field.key}Label`];

  const input = document.createElement('input');
  input.id = id;
  input.name = field.key;
  input.type = field.type;
  input.autocomplete = field.autocomplete;
  input.required = true;

  const errorEl = document.createElement('p');
  errorEl.id = `${id}-error`;
  errorEl.className = 'contact-us-form-error';
  errorEl.setAttribute('role', 'alert');
  errorEl.hidden = true;

  wrapper.append(label, input, errorEl);

  return {
    wrapper,
    input,
    errorEl,
    validate: field.validate,
    message: config[`${field.key}Error`],
  };
}

export default function decorate(block) {
  instanceCount += 1;
  const uid = `contact-us-form-${instanceCount}`;
  const config = readConfig(block);

  const heading = document.createElement('h2');
  heading.textContent = config.title;

  const form = document.createElement('form');
  form.noValidate = true;

  const fields = FIELDS.map((field) => buildField(field, config, uid));

  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.textContent = config.submitLabel;

  form.append(...fields.map(({ wrapper }) => wrapper), submit);

  const thankYou = document.createElement('div');
  thankYou.className = 'contact-us-form-thank-you';
  thankYou.setAttribute('role', 'status');
  thankYou.setAttribute('aria-live', 'polite');
  thankYou.tabIndex = -1;
  thankYou.hidden = true;

  fields.forEach(({ input, errorEl }) => {
    input.addEventListener('input', () => {
      thankYou.hidden = true;
      setError(input, errorEl, '');
    });
  });

  form.addEventListener('submit', (event) => {
    // Without an action, a native submit would put the entered values in the page URL.
    event.preventDefault();

    let firstInvalid = null;
    fields.forEach(({
      input, errorEl, validate, message,
    }) => {
      const valid = validate(input.value);
      setError(input, errorEl, valid ? '' : message);
      if (!valid && !firstInvalid) firstInvalid = input;
    });

    if (firstInvalid) {
      thankYou.hidden = true;
      thankYou.textContent = '';
      firstInvalid.focus();
      return;
    }

    form.reset();
    thankYou.textContent = config.thankYouMessage;
    thankYou.hidden = false;
    thankYou.focus();
  });

  block.replaceChildren(heading, form, thankYou);
}
