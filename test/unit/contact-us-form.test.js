/* eslint-env mocha */
import { expect } from 'chai';
import sinon from 'sinon';
import decorate, {
  validateName,
  validateEmail,
  validatePhone,
} from '../../blocks/contact-us-form/contact-us-form.js';

const AUTHORED = [
  'Get in touch',
  'Full name',
  'Email address',
  'Phone number',
  'Send message',
  'Thanks, we will be in touch.',
  'Name is required.',
  'Email looks wrong.',
  'Phone looks wrong.',
];

const SENTINEL_NAME = 'SENTINEL-NAME-7f3a';
const SENTINEL_EMAIL = 'sentinel.person7f3a@example.com';
const SENTINEL_PHONE = '+15550007133';

function buildBlock(values = []) {
  const block = document.createElement('div');
  block.className = 'contact-us-form block';
  values.forEach((value) => {
    const row = document.createElement('div');
    const cell = document.createElement('div');
    cell.textContent = value;
    row.append(cell);
    block.append(row);
  });
  document.body.append(block);
  decorate(block);
  return block;
}

function fill(block, { name = '', email = '', phone = '' }) {
  block.querySelector('input[name="name"]').value = name;
  block.querySelector('input[name="email"]').value = email;
  block.querySelector('input[name="phone"]').value = phone;
}

function submit(block) {
  const event = new window.Event('submit', { bubbles: true, cancelable: true });
  block.querySelector('form').dispatchEvent(event);
  return event;
}

function errorTexts(block) {
  return [...block.querySelectorAll('.contact-us-form-error')]
    .filter((el) => !el.hidden)
    .map((el) => el.textContent);
}

describe('contact-us-form validators', () => {
  it('validateName accepts non-empty text and rejects blank', () => {
    expect(validateName('Ada Lovelace')).to.equal(true);
    expect(validateName('')).to.equal(false);
    expect(validateName('    ')).to.equal(false);
  });

  it('validateEmail accepts well-formed addresses and rejects malformed ones', () => {
    expect(validateEmail('ada@example.com')).to.equal(true);
    expect(validateEmail('  ada@example.com  ')).to.equal(true);
    expect(validateEmail('ada@example')).to.equal(false);
    expect(validateEmail('ada@example.c')).to.equal(false);
    expect(validateEmail('ada lovelace@example.com')).to.equal(false);
    expect(validateEmail('ada@@example.com')).to.equal(false);
    expect(validateEmail('')).to.equal(false);
  });

  it('validatePhone accepts 7 to 15 digits with common separators', () => {
    expect(validatePhone('+1 (555) 123-4567')).to.equal(true);
    expect(validatePhone('555.123.4567')).to.equal(true);
    expect(validatePhone('5551234')).to.equal(true);
    expect(validatePhone('123456789012345')).to.equal(true);
  });

  it('validatePhone rejects letters, too few digits and too many digits', () => {
    expect(validatePhone('555-abc-1234')).to.equal(false);
    expect(validatePhone('123456')).to.equal(false);
    expect(validatePhone('1234567890123456')).to.equal(false);
    expect(validatePhone('')).to.equal(false);
  });
});

describe('contact-us-form decorate', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    sinon.restore();
  });

  describe('rendering', () => {
    it('renders defaults for a block with no authored rows', () => {
      const block = buildBlock();
      expect(block.querySelector('h2').textContent).to.equal('Contact us');
      const labels = [...block.querySelectorAll('label')].map((l) => l.textContent);
      expect(labels).to.deep.equal(['Name', 'Email', 'Phone']);
      expect(block.querySelector('button[type="submit"]').textContent).to.equal('Submit');
    });

    it('renders name, email and phone inputs with the right types and autocomplete', () => {
      const block = buildBlock();
      const inputs = [...block.querySelectorAll('input')];
      expect(inputs.map((i) => i.type)).to.deep.equal(['text', 'email', 'tel']);
      expect(inputs.map((i) => i.autocomplete)).to.deep.equal(['name', 'email', 'tel']);
      expect(inputs.every((i) => i.required)).to.equal(true);
    });

    it('associates every input with a visible label via for/id', () => {
      const block = buildBlock();
      block.querySelectorAll('input').forEach((input) => {
        const label = block.querySelector(`label[for="${input.id}"]`);
        expect(label).to.not.equal(null);
        expect(label.textContent.length).to.be.greaterThan(0);
      });
    });

    it('disables native validation and sets no action or method', () => {
      const form = buildBlock().querySelector('form');
      expect(form.noValidate).to.equal(true);
      expect(form.getAttribute('action')).to.equal(null);
      expect(form.getAttribute('method')).to.equal(null);
    });

    it('starts with a hidden polite status node and no visible errors', () => {
      const block = buildBlock();
      const status = block.querySelector('.contact-us-form-thank-you');
      expect(status.hidden).to.equal(true);
      expect(status.getAttribute('role')).to.equal('status');
      expect(status.getAttribute('aria-live')).to.equal('polite');
      expect(errorTexts(block)).to.deep.equal([]);
    });

    it('uses authored text for title, labels and submit label', () => {
      const block = buildBlock(AUTHORED);
      expect(block.querySelector('h2').textContent).to.equal('Get in touch');
      const labels = [...block.querySelectorAll('label')].map((l) => l.textContent);
      expect(labels).to.deep.equal(['Full name', 'Email address', 'Phone number']);
      expect(block.querySelector('button').textContent).to.equal('Send message');
    });

    it('falls back to defaults for blank or missing rows and keeps authored ones', () => {
      const block = buildBlock(['', '', '   ', 'Phone number']);
      const labels = [...block.querySelectorAll('label')].map((l) => l.textContent);
      expect(labels).to.deep.equal(['Name', 'Email', 'Phone number']);
      expect(block.querySelector('h2').textContent).to.equal('Contact us');
      expect(block.querySelector('button').textContent).to.equal('Submit');
    });

    it('gives two blocks on one page distinct ids', () => {
      const first = buildBlock();
      const second = buildBlock();
      const ids = [...first.querySelectorAll('[id]'), ...second.querySelectorAll('[id]')]
        .map((el) => el.id);
      expect(new Set(ids).size).to.equal(ids.length);
    });
  });

  describe('validation', () => {
    it('shows three errors and focuses the first input when submitted empty', () => {
      const block = buildBlock();
      submit(block);
      expect(errorTexts(block)).to.deep.equal([
        'Please enter your name.',
        'Please enter a valid email address.',
        'Please enter a valid phone number.',
      ]);
      expect(document.activeElement).to.equal(block.querySelector('input[name="name"]'));
      expect(block.querySelector('.contact-us-form-thank-you').hidden).to.equal(true);
    });

    it('uses authored error messages', () => {
      const block = buildBlock(AUTHORED);
      submit(block);
      expect(errorTexts(block)).to.deep.equal([
        'Name is required.',
        'Email looks wrong.',
        'Phone looks wrong.',
      ]);
    });

    it('wires aria-invalid and aria-describedby to the error element', () => {
      const block = buildBlock();
      submit(block);
      block.querySelectorAll('input').forEach((input) => {
        expect(input.getAttribute('aria-invalid')).to.equal('true');
        const error = document.getElementById(input.getAttribute('aria-describedby'));
        expect(error).to.not.equal(null);
        expect(error.hidden).to.equal(false);
        expect(error.getAttribute('role')).to.equal('alert');
      });
    });

    it('flags only the malformed fields and keeps the valid values', () => {
      const block = buildBlock();
      fill(block, { name: 'Ada', email: 'ada@example', phone: '555-abc' });
      submit(block);
      expect(errorTexts(block)).to.deep.equal([
        'Please enter a valid email address.',
        'Please enter a valid phone number.',
      ]);
      expect(block.querySelector('input[name="name"]').value).to.equal('Ada');
      expect(block.querySelector('input[name="name"]').hasAttribute('aria-invalid')).to.equal(false);
      expect(block.querySelector('input[name="email"]').value).to.equal('ada@example');
      expect(document.activeElement).to.equal(block.querySelector('input[name="email"]'));
    });

    it('treats whitespace-only name as invalid', () => {
      const block = buildBlock();
      fill(block, { name: '   ', email: 'ada@example.com', phone: '5551234567' });
      submit(block);
      expect(errorTexts(block)).to.deep.equal(['Please enter your name.']);
    });

    it('clears only the edited field error as the user types in each field', () => {
      const block = buildBlock();
      submit(block);
      const name = block.querySelector('input[name="name"]');
      const email = block.querySelector('input[name="email"]');
      const phone = block.querySelector('input[name="phone"]');
      email.dispatchEvent(new window.Event('input', { bubbles: true }));
      expect(email.hasAttribute('aria-invalid')).to.equal(false);
      expect(email.hasAttribute('aria-describedby')).to.equal(false);
      expect(errorTexts(block)).to.deep.equal([
        'Please enter your name.',
        'Please enter a valid phone number.',
      ]);
      phone.dispatchEvent(new window.Event('input', { bubbles: true }));
      expect(phone.hasAttribute('aria-invalid')).to.equal(false);
      expect(errorTexts(block)).to.deep.equal(['Please enter your name.']);
      expect(name.hasAttribute('aria-invalid')).to.equal(true);
    });
  });

  describe('successful submit', () => {
    const valid = { name: 'Ada Lovelace', email: 'ada@example.com', phone: '+1 555 123 4567' };

    it('shows the thank-you, clears the fields and clears all errors', () => {
      const block = buildBlock(AUTHORED);
      submit(block);
      fill(block, valid);
      submit(block);
      const status = block.querySelector('.contact-us-form-thank-you');
      expect(status.hidden).to.equal(false);
      expect(status.textContent).to.equal('Thanks, we will be in touch.');
      expect(document.activeElement).to.equal(status);
      block.querySelectorAll('input').forEach((input) => {
        expect(input.value).to.equal('');
        expect(input.hasAttribute('aria-invalid')).to.equal(false);
      });
      expect(errorTexts(block)).to.deep.equal([]);
    });

    it('uses the default thank-you message when none is authored', () => {
      const block = buildBlock();
      fill(block, valid);
      submit(block);
      expect(block.querySelector('.contact-us-form-thank-you').textContent)
        .to.equal('Thank you. We have received your data submitted through form.');
    });

    it('keeps exactly one thank-you node after repeated submissions', () => {
      const block = buildBlock();
      fill(block, valid);
      submit(block);
      fill(block, valid);
      submit(block);
      const nodes = block.querySelectorAll('.contact-us-form-thank-you');
      expect(nodes).to.have.lengthOf(1);
      expect(nodes[0].textContent).to.equal('Thank you. We have received your data submitted through form.');
    });

    it('hides the thank-you when the user starts typing again', () => {
      const block = buildBlock();
      fill(block, valid);
      submit(block);
      block.querySelector('input[name="name"]')
        .dispatchEvent(new window.Event('input', { bubbles: true }));
      expect(block.querySelector('.contact-us-form-thank-you').hidden).to.equal(true);
    });

    it('hides the thank-you when a later submit is invalid', () => {
      const block = buildBlock();
      fill(block, valid);
      submit(block);
      submit(block);
      expect(block.querySelector('.contact-us-form-thank-you').hidden).to.equal(true);
      expect(errorTexts(block)).to.have.lengthOf(3);
    });
  });

  describe('privacy', () => {
    const consoleMethods = ['log', 'info', 'warn', 'error', 'debug'];
    let consoleStubs;
    let originalFetch;
    let beaconStub;

    beforeEach(() => {
      consoleStubs = consoleMethods.map((method) => sinon.stub(console, method));
      originalFetch = global.fetch;
      global.fetch = sinon.stub().resolves({});
      beaconStub = sinon.stub();
      window.navigator.sendBeacon = beaconStub;
      window.adobeDataLayer = [];
    });

    afterEach(() => {
      global.fetch = originalFetch;
      delete window.navigator.sendBeacon;
      delete window.adobeDataLayer;
    });

    function runSubmits(block) {
      const events = [];
      events.push(submit(block));
      fill(block, { name: SENTINEL_NAME, email: 'not-an-email', phone: SENTINEL_PHONE });
      events.push(submit(block));
      fill(block, { name: SENTINEL_NAME, email: SENTINEL_EMAIL, phone: SENTINEL_PHONE });
      events.push(submit(block));
      return events;
    }

    it('prevents the native submit so values cannot reach the URL', () => {
      const events = runSubmits(buildBlock());
      expect(events.every((e) => e.defaultPrevented)).to.equal(true);
      expect(window.location.search).to.equal('');
      expect(window.location.href).to.not.include(SENTINEL_NAME);
    });

    it('makes no network call', () => {
      runSubmits(buildBlock());
      expect(global.fetch.called).to.equal(false);
      expect(beaconStub.called).to.equal(false);
    });

    it('writes nothing to the console', () => {
      runSubmits(buildBlock());
      consoleStubs.forEach((stub) => expect(stub.called).to.equal(false));
    });

    it('pushes nothing to the data layer and leaves no values in the DOM or cookies', () => {
      const block = buildBlock();
      runSubmits(block);
      expect(window.adobeDataLayer).to.have.lengthOf(0);
      expect(document.cookie).to.equal('');
      expect(block.innerHTML).to.not.include(SENTINEL_NAME);
      expect(block.innerHTML).to.not.include(SENTINEL_EMAIL);
      expect(block.innerHTML).to.not.include(SENTINEL_PHONE);
      block.querySelectorAll('input').forEach((input) => expect(input.value).to.equal(''));
    });
  });
});
