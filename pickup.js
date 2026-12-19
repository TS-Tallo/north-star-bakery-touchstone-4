'use strict';

const products = [
  { id: 'loaf', name: 'Signature Loaf', price: 8 },
  { id: 'cookie', name: 'Brown butter cookie', price: 3 },
  { id: 'box', name: 'Box of six cookies', price: 16 }
];
const storageKey = 'north-star-bakery-touchstone-4.pickup';
const limit = 12;

function readList() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey));
  } catch {
    // Browsers can block storage or contain an unreadable saved value.
    saved = null;
  }
  const quantities = {};
  for (const { id } of products) {
    const count = saved?.[id];
    quantities[id] = Number.isInteger(count) && count >= 0 && count <= limit ? count : 0;
  }
  return quantities;
}

// Refresh after a back navigation or a list change in another tab.
function watchList(refresh) {
  refresh();
  window.addEventListener('pageshow', event => {
    if (event.persisted) refresh();
  });
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) refresh();
  });
}

function setupPlanner(planner) {
  let quantities;
  const clear = document.querySelector('#clear-list');
  const status = document.querySelector('#save-status');
  const rows = products.map(product => {
    const row = document.createElement('li');
    // Only fixed product details go into this template.
    row.innerHTML = `
      <div><strong>${product.name}</strong><small>$${product.price} each</small></div>
      <div class="stepper">
        <button type="button" aria-label="Remove one ${product.name}">−</button>
        <span aria-live="polite"></span>
        <button type="button" aria-label="Add one ${product.name}">+</button>
      </div>`;
    const [minus, plus] = row.querySelectorAll('button');
    minus.addEventListener('click', () => change(product.id, -1));
    plus.addEventListener('click', () => change(product.id, 1));
    planner.querySelector('ul').append(row);
    return { product, minus, plus, count: row.querySelector('span') };
  });

  function render() {
    let total = 0;
    for (const { product, minus, plus, count } of rows) {
      const quantity = quantities[product.id];
      count.textContent = quantity;
      minus.disabled = quantity === 0;
      plus.disabled = quantity === limit;
      total += quantity * product.price;
    }
    document.querySelector('#total').textContent = '$' + total;
    clear.disabled = total === 0;
  }

  function save() {
    render();
    try {
      if (clear.disabled) {
        localStorage.removeItem(storageKey);
        status.textContent = 'Your pickup list is empty.';
      } else {
        localStorage.setItem(storageKey, JSON.stringify(quantities));
        status.textContent = 'Saved on this device. You can edit the list in the form.';
      }
    } catch {
      status.textContent = 'Storage unavailable. Copy your choices before leaving this page.';
    }
  }

  function change(id, amount) {
    quantities[id] += amount;
    save();
  }

  clear.addEventListener('click', () => {
    for (const { id } of products) quantities[id] = 0;
    save();
  });

  function restore() {
    quantities = readList();
    render();
    status.textContent = clear.disabled
      ? 'Choose up to 12 of each item.'
      : 'Restored your saved quantities from this device.';
  }

  watchList(restore);
  planner.hidden = false;
}

function setupRequest(form) {
  const savedList = document.querySelector('#saved-list');
  const result = document.querySelector('#result');
  const { name, email, kind, items } = form.elements;
  let previousList = '';

  function fillRequest() {
    const quantities = readList();
    const lines = products.filter(p => quantities[p.id] > 0)
      .map(p => quantities[p.id] + ' × ' + p.name);
    const summary = lines.join('\n');
    savedList.hidden = lines.length === 0;
    savedList.querySelector('ul').replaceChildren(...lines.map(line => {
      const li = document.createElement('li');
      li.textContent = line;
      return li;
    }));

    // Back navigation may restore a draft. Never overwrite a handwritten question.
    if (items.value === previousList && kind.value !== 'General question') {
      items.value = summary;
      if (summary) kind.value = 'Preorder';
      else if (previousList) kind.value = '';
      for (const field of [kind, items]) {
        if (field.hasAttribute('aria-invalid')) field.dispatchEvent(new Event('input'));
      }
    }
    previousList = summary;
  }

  watchList(fillRequest);
  kind.addEventListener('change', () => {
    if (kind.value === 'General question' && items.value === previousList) items.value = '';
    if (kind.value === 'Preorder' && !items.value) items.value = previousList;
  });

  const itemCheck = { field: items, message: 'List your items or enter a question.' };
  const checks = [
    { field: name, message: 'Enter your name.' },
    { field: email, message: 'Enter an email like name@example.com.' },
    { field: kind, message: 'Choose a request type.' },
    itemCheck
  ];

  function validate({ field, message }) {
    const invalid = !field.value.trim() || !field.validity.valid;
    field.setAttribute('aria-invalid', String(invalid));
    document.getElementById(field.id + '-error').textContent = invalid ? message : '';
    return invalid;
  }

  for (const check of checks) {
    const field = check.field;
    const error = document.createElement('span');
    error.className = 'error';
    error.id = field.id + '-error';
    error.setAttribute('aria-live', 'polite');
    field.after(error);
    field.setAttribute('aria-describedby', error.id);
    field.addEventListener('input', () => {
      if (field.getAttribute('aria-invalid') === 'true') validate(check);
    });
  }
  kind.addEventListener('change', () => {
    if (items.getAttribute('aria-invalid') === 'true') validate(itemCheck);
  });

  form.addEventListener('submit', event => {
    result.textContent = '';
    if (event.submitter?.formNoValidate) return;
    const errors = checks.filter(validate);
    if (errors.length) {
      event.preventDefault();
      errors[0].field.focus();
      return;
    }
    result.textContent = 'Details checked. This sample did not send an order.';
  });
  // Leave native validation in place until the inline checks are ready.
  form.noValidate = true;
}

const planner = document.querySelector('#planner');
const requestForm = document.querySelector('#inquiry form');
if (planner) setupPlanner(planner);
if (requestForm) setupRequest(requestForm);
