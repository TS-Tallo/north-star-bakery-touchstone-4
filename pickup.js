'use strict';

const products = [
  { id: 'loaf', name: 'Signature Loaf', price: 8 },
  { id: 'cookie', name: 'Brown butter cookie', price: 3 },
  { id: 'box', name: 'Box of six cookies', price: 16 }
];
const storageKey = 'north-star-bakery-touchstone-4.pickup';
const limit = 12;
const boxSize = 6;
const singlePrice = products.find(p => p.id === 'cookie').price;
const boxPrice = products.find(p => p.id === 'box').price;
const savings = boxSize * singlePrice - boxPrice;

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
  const tip = planner.querySelector('#box-tip');
  const swap = planner.querySelector('#box-swap');
  let boxed = 0;

  function availableBoxes() {
    return Math.min(Math.floor(quantities.cookie / boxSize), limit - quantities.box);
  }

  function showBoxOffer() {
    const count = boxed || availableBoxes();
    tip.hidden = count === 0 || savings <= 0;
    if (tip.hidden) return;
    const deal = count === 1 ? 'a box' : count + ' boxes';
    const amount = count === 1 ? 'six' : String(count * boxSize);
    planner.querySelector('#tip-title').textContent = boxed
      ? 'Boxed up! You saved $' + savings * count + '.'
      : 'A tip from the baker';
    planner.querySelector('#tip-detail').textContent = boxed
      ? 'We grouped ' + amount + ' cookies into ' + deal + '.'
      : 'Pay $' + boxPrice * count + ' for ' + deal + ' or $' + boxSize * singlePrice * count + ' for singles.';
    swap.textContent = boxed ? 'Undo' : 'Box up ' + amount + ' & save $' + savings * count;
  }

  swap.addEventListener('click', () => {
    const boxes = boxed ? -boxed : availableBoxes();
    quantities.cookie -= boxes * boxSize;
    quantities.box += boxes;
    boxed = boxed ? 0 : boxes;
    save();
  });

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
    showBoxOffer();
  }

  function save() {
    render();
    try {
      if (clear.disabled) {
        localStorage.removeItem(storageKey);
        status.textContent = 'Your bakery bag is empty.';
      } else {
        localStorage.setItem(storageKey, JSON.stringify(quantities));
        status.textContent = 'Your bag is saved on this device.';
      }
    } catch {
      status.textContent = 'Storage unavailable. Copy your choices before leaving this page.';
    }
  }

  function change(id, amount) {
    boxed = 0;
    quantities[id] += amount;
    save();
  }

  clear.addEventListener('click', () => {
    boxed = 0;
    for (const { id } of products) quantities[id] = 0;
    save();
  });

  function restore() {
    boxed = 0;
    quantities = readList();
    render();
    status.textContent = clear.disabled
      ? 'Choose up to 12 of each item.'
      : 'Welcome back! Your bakery bag is right where you left it.';
  }

  watchList(restore);
  planner.hidden = false;
}

function setupRequest(form) {
  const savedList = document.querySelector('#saved-list');
  const result = document.querySelector('#result');
  const { name, email, kind, items, notes, day } = form.elements;
  const dialog = form.closest('dialog');
  const opener = document.querySelector('[commandfor="inquiry"]');

  function hideNote() {
    result.hidden = true;
    savedList.hidden = !savedList.querySelector('li');
    opener.querySelector('span').textContent = 'Prepare my note';
  }

  function showNote() {
    const pickup = kind.value === 'Preorder';
    result.querySelector('h3').textContent = pickup ? 'Your pickup note' : 'Your question';
    const lines = [name.value.trim(), email.value.trim()];
    if (pickup && day.value) {
      const date = new Date(day.value + 'T12:00:00');
      lines.push('Pickup on ' + date.toLocaleDateString('en-US', { dateStyle: 'full' }));
    }
    lines.push('', items.value.trim());
    if (notes.value.trim()) lines.push('Allergy notes: ' + notes.value.trim());
    result.querySelector('#summary').textContent = lines.join('\n');
    savedList.hidden = true;
    result.hidden = false;
    opener.querySelector('span').textContent = 'Edit my note';
  }

  form.addEventListener('input', hideNote);
  dialog.addEventListener('close', () => {
    if (!result.hidden) result.focus();
  });
  let previousList = '';

  function fillRequest() {
    const quantities = readList();
    const lines = products.filter(p => quantities[p.id] > 0)
      .map(p => quantities[p.id] + ' × ' + p.name);
    const summary = lines.join('\n');
    if (summary !== previousList) hideNote();
    savedList.hidden = !result.hidden || lines.length === 0;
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
    if (event.submitter?.formNoValidate) return;
    const errors = checks.filter(validate);
    if (errors.length) {
      event.preventDefault();
      errors[0].field.focus();
      return;
    }
    showNote();
  });
  // Leave native validation in place until the inline checks are ready.
  form.noValidate = true;
}

const planner = document.querySelector('#planner');
const requestForm = document.querySelector('#inquiry form');
if (planner) setupPlanner(planner);
if (requestForm) setupRequest(requestForm);
