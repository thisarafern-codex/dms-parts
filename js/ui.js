/* DMS Parts — screens and routing.
   Single-file vanilla SPA, hash routing, no framework. */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var titleEl = document.getElementById('title');
  var subEl = document.getElementById('subtitle');
  var backBtn = document.getElementById('back');

  // Real manufacturer colours, computed to a verified 7:1 (WCAG AAA) contrast
  // pair for both light and dark mode. Only brands we could confirm a real
  // colour for are here — anything else keeps the app's plain neutral tile.
  // See tools/ — there is no build step for this, the values are hand-baked.
  var BRAND_COLORS = {
    'Kubota':      { bgL: '#ff6600', fgL: '#000000', bgD: '#8f3900', fgD: '#ffffff' },
    'Caterpillar': { bgL: '#ffcd00', fgL: '#000000', bgD: '#b89400', fgD: '#000000' },
    'Doosan':      { bgL: '#0017a8', fgL: '#ffffff', bgD: '#0017a8', fgD: '#ffffff' },
    'John Deere':  { bgL: '#295e20', fgL: '#ffffff', bgD: '#295e20', fgD: '#ffffff' },
    'JCB':         { bgL: '#f9b101', fgL: '#000000', bgD: '#cb9001', fgD: '#000000' },
    'Takeuchi':    { bgL: '#b10003', fgL: '#ffffff', bgD: '#ad0003', fgD: '#ffffff' },
    'Hyundai':     { bgL: '#00287a', fgL: '#ffffff', bgD: '#00287a', fgD: '#ffffff' },
    'Komatsu':     { bgL: '#ffc800', fgL: '#000000', bgD: '#b89000', fgD: '#000000' },
    'Hitachi':     { bgL: '#f5701b', fgL: '#000000', bgD: '#933d06', fgD: '#ffffff' },
    'Kobelco':     { bgL: '#00aad2', fgL: '#000000', bgD: '#00aad2', fgD: '#000000' },
    'Yanmar':      { bgL: '#ab1a14', fgL: '#ffffff', bgD: '#9c1812', fgD: '#ffffff' },
    'Bobcat':      { bgL: '#f36d49', fgL: '#000000', bgD: '#a22b0b', fgD: '#ffffff' },
    'Mitsubishi':  { bgL: '#b3000e', fgL: '#ffffff', bgD: '#ad000e', fgD: '#ffffff' },
    'Toro':        { bgL: '#ad2016', fgL: '#ffffff', bgD: '#9a1d14', fgD: '#ffffff' }
  };

  function brandTileStyle(name) {
    var c = BRAND_COLORS[name];
    if (!c) return '';
    return ' style="--tile-bg-light:' + c.bgL + ';--tile-fg-light:' + c.fgL +
           ';--tile-bg-dark:' + c.bgD + ';--tile-fg-dark:' + c.fgD + '"';
  }


  // ---------------------------------------------------------------- helpers
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function setHead(title, sub, canBack) {
    titleEl.childNodes[0].nodeValue = title;
    subEl.textContent = sub || '';
    backBtn.hidden = !canBack;
    document.title = title === 'DMS Parts' ? 'DMS Parts' : title + ' — DMS Parts';
  }

  function render(html) { app.innerHTML = html; window.scrollTo(0, 0); }

  var toastEl = document.getElementById('toast'), toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
  }

  function go(hash) { location.hash = hash; }

  function fail(err) {
    console.error(err);
    render('<div class="note warn"><b>Something went wrong.</b><br>' +
           esc(err && err.message || err) + '</div>' +
           '<a class="btn ghost" href="#/">Back to the start</a>');
  }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }

  // Parts fitted to a kit line, resolved through the join store.
  function partsForLine(lineId) {
    return DB.byIndex('kit_line_parts', 'kit_line_id', lineId).then(function (links) {
      links.sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); });
      return Promise.all(links.map(function (l) {
        return DB.get('parts', l.part_id).then(function (p) {
          return p ? { link: l, part: p } : null;
        });
      })).then(function (rows) { return rows.filter(Boolean); });
    });
  }

  // ---------------------------------------------------------------- screens

  function brandTile(b) {
    return '<a class="tile"' + brandTileStyle(b.name) +
      ' href="#/brand/' + encodeURIComponent(b.name) + '">' +
      '<b>' + esc(b.name) + '</b></a>';
  }

  function screenBrands() {
    setHead('DMS Parts', 'Pick a brand', false);
    return DB.all('models').then(function (models) {
      var live = models.filter(function (m) { return !m.hidden; });
      var counts = {};
      live.forEach(function (m) { counts[m.brand] = true; });
      return DB.all('brands').then(function (brands) {
        var known = brands.filter(function (b) { return counts[b.name]; });
        // Alphabetical, with Unassigned pinned last — it isn't a real brand
        // name, so sorting it in among the U's would be misleading.
        known.sort(function (a, b) {
          if (a.name === 'Unassigned') return 1;
          if (b.name === 'Unassigned') return -1;
          return a.name.localeCompare(b.name);
        });
        if (!known.length) {
          return render('<p class="empty">No machines yet.</p>');
        }
        render('<label for="bfilter">Find a brand</label>' +
          '<input id="bfilter" type="search" autocomplete="off" ' +
          'autocapitalize="words" enterkeyhint="search">' +
          '<div class="grid" id="bgrid" style="margin-top:.75rem">' + known.map(brandTile).join('') + '</div>');

        var input = document.getElementById('bfilter');
        input.addEventListener('input', function () {
          var q = input.value.trim().toLowerCase();
          var grid = document.getElementById('bgrid');
          grid.innerHTML = known.filter(function (b) {
            return !q || b.name.toLowerCase().indexOf(q) !== -1;
          }).map(brandTile).join('') ||
            '<p class="empty">Nothing matches &ldquo;' + esc(input.value) + '&rdquo;.</p>';
        });
      });
    });
  }

  function screenBrand(name) {
    setHead(name, 'Pick a machine', true);
    return DB.byIndex('models', 'brand', name).then(function (models) {
      var live = models.filter(function (m) { return !m.hidden; });
      live.sort(function (a, b) { return a.display.localeCompare(b.display); });
      if (!live.length) return render('<p class="empty">No machines under ' + esc(name) + '.</p>');

      var html = '<label for="mfilter">Find a machine</label>' +
        '<input id="mfilter" type="search" autocomplete="off" ' +
        'autocapitalize="characters" enterkeyhint="search">' +
        '<ul class="list" id="mlist">';
      live.forEach(function (m) {
        html += modelRow(m);
      });
      html += '</ul>';
      render(html);

      // Search matches the aliases too, so typing 'U 55' finds 'U55-4' even
      // though that spelling was folded away.
      var input = document.getElementById('mfilter');
      input.addEventListener('input', function () {
        var q = Seed.partKey(input.value);
        var list = document.getElementById('mlist');
        var shown = 0;
        list.innerHTML = live.filter(function (m) {
          if (!q) return true;
          if (m.key.indexOf(q) !== -1) return true;
          return (m.aliases || []).some(function (a) {
            return Seed.partKey(a).indexOf(q) !== -1;
          });
        }).map(function (m) { shown += 1; return modelRow(m); }).join('') ||
          '<li class="empty">Nothing matches &ldquo;' + esc(input.value) + '&rdquo;.</li>';
      });
    });
  }

  function modelRow(m) {
    return '<li><a class="row" href="#/model/' + encodeURIComponent(m.key) + '">' +
      '<span class="grow"><span class="title">' + esc(m.display) + '</span></span>' +
      '<span class="chev">&rsaquo;</span></a></li>';
  }

  function screenModel(key) {
    return DB.oneByIndex('models', 'key', key).then(function (model) {
      if (!model) return render('<p class="empty">That machine is not on file.</p>');
      setHead(model.display, model.brand, true);
      return DB.byIndex('kits', 'model_id', model.id).then(function (kits) {
        kits.sort(function (a, b) {
          if (a.interval_hours && b.interval_hours) return a.interval_hours - b.interval_hours;
          if (a.interval_hours) return -1;
          if (b.interval_hours) return 1;
          return (a.sort || 0) - (b.sort || 0);
        });
        return Promise.all(kits.map(function (k) {
          return DB.byIndex('kit_lines', 'kit_id', k.id).then(function (lines) {
            return Promise.all(lines.map(function (l) {
              return DB.byIndex('kit_line_parts', 'kit_line_id', l.id);
            })).then(function (linkSets) {
              var filled = linkSets.filter(function (s) { return s.length; }).length;
              return { kit: k, lines: lines.length, filled: filled };
            });
          });
        })).then(function (rows) {
          var html = '<ul class="list">' + oilRowHtml(model) + '</ul>' +
            '<h3>Service kits</h3><ul class="list">';
          rows.forEach(function (r) {
            var state = r.lines === 0 ? 'No filters listed yet'
              : r.filled === r.lines ? 'All ' + r.lines + ' part numbers filled in'
              : r.filled + ' of ' + r.lines + ' part numbers filled in';
            html += '<li><a class="row" href="#/kit/' + r.kit.id + '">' +
              '<span class="grow"><span class="title">' + esc(kitName(r.kit)) + '</span>' +
              '<span class="meta">' + esc(state) + '</span></span>' +
              '<span class="chev">&rsaquo;</span></a></li>';
          });
          html += '</ul>';
          render(html);
        });
      });
    });
  }

  function kitName(kit) {
    if (kit.interval_hours) return kit.interval_hours + ' hours';
    return kit.label || 'Service';
  }

  // Fixed fields on the model, not a per-kit thing — the same machine takes
  // the same oil regardless of which service interval he's doing.
  var OIL_FIELDS = [
    { key: 'oil_engine', label: 'Engine oil' },
    { key: 'oil_hydraulic', label: 'Hydraulic oil' },
    { key: 'oil_gear', label: 'Gear oil' }
  ];

  function oilRowHtml(model) {
    var filled = OIL_FIELDS.filter(function (f) { return model[f.key]; });
    var state = filled.length === 0 ? 'Not filled in yet'
      : filled.map(function (f) { return f.label + ' ' + model[f.key] + 'L'; }).join(' · ');
    return '<li><a class="row" href="#/oil/' + model.id + '">' +
      '<span class="grow"><span class="title">Oil litres</span>' +
      '<span class="meta">' + esc(state) + '</span></span>' +
      '<span class="chev">&rsaquo;</span></a></li>';
  }

  /* How much of each oil this machine takes — fixed per model, not per kit.
     Free text, not a strict number: dad might write "5.5" or "~5", and
     nothing here does arithmetic on it the way price does. */
  function screenOil(modelId) {
    modelId = Number(modelId);
    return DB.get('models', modelId).then(function (model) {
      if (!model) return render('<p class="empty">That machine is not on file.</p>');
      setHead(model.display, 'Oil litres', true);
      var html = OIL_FIELDS.map(function (f) {
        return '<label for="' + f.key + '">' + esc(f.label) + '</label>' +
          '<div class="unit-input unit-suffix">' +
          '<input id="' + f.key + '" type="text" inputmode="decimal" autocomplete="off" ' +
          'value="' + esc(model[f.key] || '') + '"><span class="unit">L</span></div>';
      }).join('');
      html += '<div class="btnrow" style="margin-top:1.25rem">' +
        '<button class="btn" data-act="save-oil" data-model="' + modelId + '">Save</button>' +
        '<button class="btn ghost" data-act="cancel">Cancel</button></div>' +
        '<div class="btnrow"><button class="btn ghost" data-act="copy-oil" data-model="' + modelId +
        '">Copy from another machine</button></div>';
      render(html);
    });
  }

  function screenCopyOil(modelId) {
    modelId = Number(modelId);
    return DB.all('models').then(function (models) {
      setHead('Oil litres', 'Pick a machine', true);
      var live = models.filter(function (m) { return !m.hidden && m.id !== modelId; })
        .sort(function (a, b) { return a.display.localeCompare(b.display); });
      render('<p class="muted">Pick a machine to copy its oil litres from. ' +
        'Anything you’ve already filled in here is left alone.</p>' +
        '<ul class="list">' + live.map(function (m) {
          return '<li><button class="row" data-act="do-copy-oil" data-model="' + modelId +
            '" data-source="' + m.id + '"><span class="grow"><span class="title">' +
            esc(m.display) + '</span><span class="meta">' + esc(m.brand) + '</span></span>' +
            '<span class="chev">&rsaquo;</span></button></li>';
        }).join('') + '</ul>');
    });
  }

  // ------------------------------------------------------------- kit screen
  /* The kit page is a plain list of categories now (Engine oil filter, Air
     filter, ...) — tap one to see and add its part numbers. Keeps the kit
     page itself short even once he's filled most positions in. */
  function screenKit(id) {
    id = Number(id);
    return DB.get('kits', id).then(function (kit) {
      if (!kit) return render('<p class="empty">That kit is not on file.</p>');
      return DB.get('models', kit.model_id).then(function (model) {
        setHead(model ? model.display : 'Kit', kitName(kit), true);
        return DB.byIndex('kit_lines', 'kit_id', id).then(function (lines) {
          lines.sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); });
          return Promise.all(lines.map(function (l) {
            return DB.byIndex('kit_line_parts', 'kit_line_id', l.id).then(function (links) {
              return { line: l, count: links.length };
            });
          })).then(function (rows) {
            var html = '';
            if (!rows.length) {
              html += '<div class="note">No filter positions on this kit yet. ' +
                      'Add the ones this machine takes.</div>';
            } else {
              html += '<ul class="list">' + rows.map(function (r) {
                var state = r.count ? plural(r.count, 'part number') + ' saved' : 'No part number yet';
                return '<li><a class="row" href="#/slot/' + r.line.id + '">' +
                  '<span class="grow"><span class="title">' + esc(r.line.slot) + '</span>' +
                  '<span class="meta">' + esc(state) + '</span></span>' +
                  '<span class="chev">&rsaquo;</span></a></li>';
              }).join('') + '</ul>';
            }
            html += '<div class="btnrow">' +
              '<button class="btn ghost" data-act="add-slot" data-kit="' + id + '">+ Add a filter position</button>' +
              '<button class="btn ghost" data-act="copy-kit" data-kit="' + id + '">Copy from another machine</button>' +
              '</div>';
            render(html);
          });
        });
      });
    });
  }

  function partRowHtml(line, r) {
    var p = r.part;
    var meta = [p.manufacturer, p.supplier].filter(Boolean).join(' · ');
    return '<div class="part">' +
      '<button class="num pn ' + (p.kind === 'oem' ? 'oem' : 'after') + '" ' +
        'data-act="copy" data-num="' + esc(p.number_display) + '" ' +
        'title="Tap to copy">' + esc(p.number_display) + '</button>' +
      '<div class="partmeta">' +
        '<span class="tag ' + (p.kind === 'oem' ? 'oem' : 'after') + '">' +
          (p.kind === 'oem' ? 'Genuine' : 'Aftermarket') + '</span>' +
        (p.unverified ? '<span class="tag unverified">Unchecked</span>' : '') +
        // The two buttons wrap as one unit, so they can never end up split
        // across lines when the text size is turned right up.
        '<span class="partacts">' +
          '<button class="iconbtn" data-act="edit-part" data-part="' + p.id + '" ' +
            'data-line="' + line.id + '" aria-label="Edit ' + esc(p.number_display) + '">&#9998;</button>' +
          '<button class="iconbtn" data-act="unlink" data-link="' + r.link.id + '" ' +
            'aria-label="Remove ' + esc(p.number_display) + ' from this position">&times;</button>' +
        '</span>' +
        // Supplier detail gets its own line: at the largest text size it has
        // nowhere near enough room beside the tag and the two buttons.
        (meta ? '<span class="muted small partsub">' + esc(meta) + '</span>' : '') +
      '</div></div>';
  }

  /* Read-only saved numbers shrink to fit too — dad specifically doesn't
     want to have to slide sideways to read one. Same idea as the add-part
     input's auto-shrink: cache each button's normal CSS size once, then
     step its own font down until it fits its own box, floored so it never
     gets illegibly small. .part .num's own overflow-x:auto stays as a
     backstop for the rare number too long even at the floor. */
  function fitPartNumbers(root) {
    var els = (root || document).querySelectorAll('.part .num');
    Array.prototype.forEach.call(els, function (el) {
      if (!el.dataset.baseSize) {
        el.dataset.baseSize = String(parseFloat(getComputedStyle(el).fontSize));
      }
      var minPx = 15;
      var size = parseFloat(el.dataset.baseSize);
      el.style.fontSize = size + 'px';
      while (el.scrollWidth > el.clientWidth && size > minPx) {
        size -= 1;
        el.style.fontSize = size + 'px';
      }
    });
  }

  function partsListHtml(line, parts, hasAny) {
    if (!parts.length) {
      return '<p class="muted small">' +
        (hasAny ? 'Nothing matches that.' : 'No part number yet.') + '</p>';
    }
    return parts.map(function (r) { return partRowHtml(line, r); }).join('');
  }

  /* One filter position's own page: every genuine/aftermarket number saved
     for it, with a filter box once there are enough to be worth narrowing —
     he's expecting several aftermarket options per position over time. */
  function screenSlot(lineId) {
    lineId = Number(lineId);
    return DB.get('kit_lines', lineId).then(function (line) {
      if (!line) return render('<p class="empty">That filter position is gone.</p>');
      return DB.get('kits', line.kit_id).then(function (kit) {
        return DB.get('models', kit ? kit.model_id : null).then(function (model) {
          setHead(line.slot, model && kit ? model.display + ' · ' + kitName(kit) : '', true);
          return partsForLine(lineId).then(function (parts) {
            var html = '';
            if (parts.length > 4) {
              html += '<label for="pfilter">Filter these part numbers</label>' +
                '<input id="pfilter" type="search" autocomplete="off" ' +
                'autocapitalize="characters">';
            }
            html += '<div id="partlist">' + partsListHtml(line, parts, false) + '</div>' +
              '<div class="btnrow" style="margin-top:.6rem">' +
              '<button class="btn" data-act="add-part" data-line="' + lineId + '">+ Add part number</button>' +
              '</div><div class="btnrow">' +
              '<button class="btn danger" data-act="del-slot" data-line="' + lineId + '">' +
              'Remove this filter position</button></div>';
            render(html);
            fitPartNumbers();

            var input = document.getElementById('pfilter');
            if (input) {
              input.addEventListener('input', function () {
                var q = input.value.trim().toLowerCase();
                var filtered = !q ? parts : parts.filter(function (r) {
                  var p = r.part;
                  return (p.number_display || '').toLowerCase().indexOf(q) !== -1 ||
                    (p.manufacturer || '').toLowerCase().indexOf(q) !== -1 ||
                    (p.supplier || '').toLowerCase().indexOf(q) !== -1 ||
                    (p.kind === 'oem' ? 'genuine' : 'aftermarket').indexOf(q) !== -1;
                });
                document.getElementById('partlist').innerHTML = partsListHtml(line, filtered, true);
                fitPartNumbers();
              });
            }
          });
        });
      });
    });
  }

  window.UI = { esc: esc, render: render, setHead: setHead, toast: toast, go: go,
                fail: fail, plural: plural, partsForLine: partsForLine,
                kitName: kitName, screenKit: screenKit, screenSlot: screenSlot,
                screenBrands: screenBrands, screenBrand: screenBrand,
                screenModel: screenModel, modelRow: modelRow,
                screenOil: screenOil, screenCopyOil: screenCopyOil,
                OIL_FIELDS: OIL_FIELDS };
})();

/* ---- part entry, search, cleanup, backup, routing ---------------------- */
(function () {
  'use strict';

  var esc = UI.esc, render = UI.render, setHead = UI.setHead, toast = UI.toast;
  var go = UI.go, fail = UI.fail, plural = UI.plural;
  var app = document.getElementById('app');

  function money(cents) {
    if (cents === null || cents === undefined || cents === '') return '';
    return '$' + (cents / 100).toFixed(2);
  }
  function toCents(text) {
    var n = parseFloat(String(text).replace(/[^0-9.]/g, ''));
    return isNaN(n) ? null : Math.round(n * 100);
  }

  // Aftermarket filter-brand names (Sakura, Donaldson, ...) picked on the
  // part form rather than typed. Genuine doesn't need this store at all —
  // its brand is always just the machine's own, never a stored choice.
  function findAftermarketBrand(name) {
    var key = name.trim().toLowerCase();
    return DB.all('aftermarket_brands').then(function (brands) {
      return brands.filter(function (b) { return b.name.toLowerCase() === key; })[0] || null;
    });
  }

  /* Reuses an existing brand (any case) rather than creating a look-alike
     duplicate, same as the machine-brand version of this. */
  function ensureAftermarketBrand(name) {
    name = name.trim();
    return findAftermarketBrand(name).then(function (existing) {
      if (existing) return existing.name;
      return DB.put('aftermarket_brands', { name: name }).then(function () { return name; });
    });
  }

  /* Starting options so the picker isn't empty on a fresh install. Whatever
     dad adds from here on sticks around for every future part, not just the
     one he was adding when he added it. */
  function ensureDefaultAftermarketBrands() {
    return DB.count('aftermarket_brands').then(function (n) {
      if (n) return null;
      return ['Sakura', 'Donaldson', 'HIFI'].reduce(function (chain, name) {
        return chain.then(function () { return ensureAftermarketBrand(name); });
      }, Promise.resolve());
    });
  }

  // ------------------------------------------------------------ part form
  /* Every part ever saved, but keyed down to just the ones already used on
     a same-brand machine — a Sakura filter used on another Kubota is a
     realistic reuse; one only ever used on a Hitachi almost never is, and
     showing it just buries the numbers he actually wants. */
  function partsUsedByBrand(brand) {
    return Promise.all([DB.all('models'), DB.all('kits'), DB.all('kit_lines'), DB.all('kit_line_parts')])
      .then(function (res) {
        var models = res[0], kits = res[1], lines = res[2], links = res[3];
        var modelIds = {};
        models.forEach(function (m) { if (m.brand === brand) modelIds[m.id] = true; });
        var kitIds = {};
        kits.forEach(function (k) { if (modelIds[k.model_id]) kitIds[k.id] = true; });
        var lineIds = {};
        lines.forEach(function (l) { if (kitIds[l.kit_id]) lineIds[l.id] = true; });
        var partIds = {};
        links.forEach(function (kl) { if (lineIds[kl.kit_line_id]) partIds[kl.part_id] = true; });
        return partIds;
      });
  }

  /* Shrinks the part-number input's text to fit rather than letting it
     overflow the box — the box's normal size is cached once so it can grow
     back when he deletes characters, not just ratchet smaller forever. */
  function fitPartNumberFont(input) {
    if (!input.dataset.baseSize) {
      input.dataset.baseSize = String(parseFloat(getComputedStyle(input).fontSize));
    }
    var base = parseFloat(input.dataset.baseSize);
    var minPx = 15;
    var size = base;
    input.style.fontSize = size + 'px';
    while (input.scrollWidth > input.clientWidth && size > minPx) {
      size -= 1;
      input.style.fontSize = size + 'px';
    }
  }

  function screenPart(lineId, partId) {
    lineId = Number(lineId);
    return DB.get('kit_lines', lineId).then(function (line) {
      if (!line) return render('<p class="empty">That filter position is gone.</p>');
      return DB.get('kits', line.kit_id).then(function (kit) {
        return DB.get('models', kit ? kit.model_id : null).then(function (model) {
          var loadPart = partId ? DB.get('parts', Number(partId)) : Promise.resolve(null);
          var machineBrand = model ? model.brand : 'this machine';
          return Promise.all([loadPart, DB.all('parts'), DB.all('aftermarket_brands'),
                              partsUsedByBrand(machineBrand)])
              .then(function (res) {
            var part = res[0], allParts = res[1], aftBrands = res[2], brandPartIds = res[3];
            setHead(line.slot, part ? 'Edit part number' : 'Add a part number', true);

            var kind = part ? part.kind : 'oem';
            var reusable = allParts.filter(function (p) { return brandPartIds[p.id]; });

            aftBrands.sort(function (a, b) { return a.name.localeCompare(b.name); });
            var aftNames = aftBrands.map(function (b) { return b.name; });
            // Editing a part whose brand predates the picker (or otherwise
            // isn't in the list) — keep it selectable rather than losing it.
            var currentAft = (part && part.kind === 'aftermarket') ? part.manufacturer : '';
            if (currentAft && aftNames.indexOf(currentAft) === -1) aftNames.unshift(currentAft);

            var html = '<label for="num">Part number</label>' +
              '<input id="num" class="pn" type="text" autocomplete="off" ' +
              'autocapitalize="characters" spellcheck="false" enterkeyhint="done" ' +
              'value="' + esc(part ? part.number_display : '') + '">' +
              '<div id="dupe"></div>' +
              '<div class="btnrow" style="margin-top:.6rem">' +
              '<button class="btn" data-act="save-part" data-line="' + lineId + '" ' +
                'data-part="' + (part ? part.id : '') + '">Save</button></div>' +
              '<label>Genuine or aftermarket?</label>' +
              '<div class="seg" id="kind">' +
                '<button type="button" data-kind="oem" aria-pressed="' + (kind === 'oem') + '">Genuine</button>' +
                '<button type="button" data-kind="aftermarket" aria-pressed="' + (kind !== 'oem') + '">Aftermarket</button>' +
              '</div>' +
              '<div id="oemBrand"' + (kind === 'oem' ? '' : ' hidden') + '>' +
                '<div class="note small" style="margin-top:.75rem">Genuine parts are ' +
                '<b>' + esc(machineBrand) + '</b> brand — the machine’s own.</div>' +
              '</div>' +
              '<div id="aftBrand"' + (kind === 'oem' ? ' hidden' : '') + '>' +
                '<label for="aftmfr">Brand</label>' +
                '<select id="aftmfr">' +
                  aftNames.map(function (n) {
                    return '<option' + (n === currentAft ? ' selected' : '') + '>' + esc(n) + '</option>';
                  }).join('') +
                  '<option value="__add__">+ Add a new brand…</option>' +
                '</select>' +
              '</div>' +
              '<label for="sup">Where from <span class="muted small">(optional)</span></label>' +
              '<input id="sup" type="text" autocomplete="off" value="' + esc(part ? part.supplier : '') + '">' +
              '<label for="price">Price each <span class="muted small">(optional)</span></label>' +
              '<div class="unit-input unit-prefix"><span class="unit">$</span>' +
              '<input id="price" type="text" inputmode="decimal" value="' + esc(part ? money(part.price_cents) : '') + '"></div>' +
              '<label for="notes">Notes <span class="muted small">(optional)</span></label>' +
              '<textarea id="notes" rows="2">' + esc(part ? part.notes : '') + '</textarea>';

            if (part && part.unverified) {
              html += '<div class="note warn small">This number came from a note and ' +
                      'has not been checked yet. Saving marks it checked.</div>';
            }
            html += '<div class="btnrow" style="margin-top:1.25rem">' +
              '<button class="btn" data-act="save-part" data-line="' + lineId + '" ' +
                'data-part="' + (part ? part.id : '') + '">Save</button>' +
              '<button class="btn ghost" data-act="cancel">Cancel</button></div>';

            if (!part && reusable.length) {
              html += '<h3>Or reuse a number you already have</h3>' +
                '<p class="muted small">Only numbers already used on another ' +
                esc(machineBrand) + ' machine &mdash; no need to type it twice.</p>' +
                '<label for="reuse" class="small">Search saved numbers</label>' +
                '<input id="reuse" type="search" autocomplete="off">' +
                '<ul class="list" id="reuselist"></ul>';
            }
            render(html);

            var num = document.getElementById('num');
            num.addEventListener('input', function () {
              checkDupe(num.value, part);
              fitPartNumberFont(num);
            });
            if (!part) num.focus();
            checkDupe(num.value, part);
            fitPartNumberFont(num);

            document.getElementById('kind').addEventListener('click', function (e) {
              var btn = e.target.closest('button');
              if (!btn) return;
              var isOem = btn.getAttribute('data-kind') === 'oem';
              document.getElementById('oemBrand').hidden = !isOem;
              document.getElementById('aftBrand').hidden = isOem;
            });

            var aftSelect = document.getElementById('aftmfr');
            var lastRealValue = aftSelect.value === '__add__' ? '' : aftSelect.value;
            aftSelect.addEventListener('change', function () {
              if (aftSelect.value !== '__add__') { lastRealValue = aftSelect.value; return; }
              var name = (prompt('New aftermarket brand name?') || '').trim();
              if (!name) { aftSelect.value = lastRealValue; return; }
              ensureAftermarketBrand(name).then(function (saved) {
                var already = Array.prototype.some.call(aftSelect.options, function (o) {
                  return o.value === saved;
                });
                if (!already) {
                  var opt = document.createElement('option');
                  opt.textContent = saved;
                  aftSelect.insertBefore(opt, aftSelect.lastElementChild);
                }
                aftSelect.value = saved;
                lastRealValue = saved;
                toast('Added ' + saved);
              }).catch(function (e) { aftSelect.value = lastRealValue; fail(e); });
            });

            var reuse = document.getElementById('reuse');
            if (reuse) {
              reusable.sort(function (a, b) { return a.number_key.localeCompare(b.number_key); });
              reuse.addEventListener('input', function () {
                var q = Seed.partKey(reuse.value);
                var list = document.getElementById('reuselist');
                if (!q) { list.innerHTML = ''; return; }
                var hits = reusable.filter(function (p) {
                  return p.number_key.indexOf(q) !== -1;
                }).slice(0, 12);
                list.innerHTML = hits.length ? hits.map(function (p) {
                  return '<li><button class="row" data-act="link-existing" data-part="' + p.id +
                    '" data-line="' + lineId + '"><span class="grow">' +
                    '<span class="title pn">' + esc(p.number_display) + '</span>' +
                    '<span class="meta">' + esc([p.kind === 'oem' ? 'Genuine' : 'Aftermarket',
                      p.manufacturer].filter(Boolean).join(' · ')) + '</span></span>' +
                    '<span class="chev">+</span></button></li>';
                }).join('') : '<li class="empty small">No saved number matches that.</li>';
              });
            }
          });
        });
      });
    });
  }

  /* Warn before the same filter forks into two records under two spellings. */
  function checkDupe(value, currentPart) {
    var box = document.getElementById('dupe');
    if (!box) return;
    var key = Seed.partKey(value);
    if (!key) { box.innerHTML = ''; return; }
    DB.oneByIndex('parts', 'number_key', key).then(function (hit) {
      if (!hit || (currentPart && hit.id === currentPart.id)) { box.innerHTML = ''; return; }
      box.innerHTML = '<div class="note small" style="margin-top:.5rem">' +
        'Already saved as <b class="pn">' + esc(hit.number_display) + '</b>' +
        (hit.manufacturer ? ' (' + esc(hit.manufacturer) + ')' : '') +
        '. Saving will link to that same part.</div>';
    });
  }

  /* Genuine's brand is never a stored choice — it's always whatever machine
     this kit belongs to, read fresh rather than trusted from the form. */
  function resolveManufacturer(lineId, kind) {
    if (kind === 'aftermarket') {
      var sel = document.getElementById('aftmfr');
      return Promise.resolve(sel ? sel.value : '');
    }
    return DB.get('kit_lines', Number(lineId)).then(function (line) {
      return DB.get('kits', line.kit_id);
    }).then(function (kit) {
      return DB.get('models', kit.model_id);
    }).then(function (model) {
      return model ? model.brand : '';
    });
  }

  function saveParticular(lineId, partId) {
    var display = document.getElementById('num').value.trim();
    if (!display) { toast('Type a part number first.'); return Promise.resolve(); }
    var key = Seed.partKey(display);
    var pressed = document.querySelector('#kind button[aria-pressed="true"]');
    var kind = pressed ? pressed.getAttribute('data-kind') : 'oem';

    return resolveManufacturer(lineId, kind).then(function (manufacturer) {
      var fields = {
        number_display: display,
        number_key: key,
        kind: kind,
        manufacturer: manufacturer,
        supplier: document.getElementById('sup').value.trim(),
        price_cents: toCents(document.getElementById('price').value),
        notes: document.getElementById('notes').value.trim(),
        unverified: 0,
        updated_at: new Date().toISOString()
      };

      return DB.oneByIndex('parts', 'number_key', key).then(function (existing) {
        // Editing this record, or merging onto one that already holds the number.
        var target = null;
        if (partId) target = Number(partId);
        if (existing && (!target || existing.id !== target)) target = existing.id;

        if (target) {
          return DB.get('parts', target).then(function (row) {
            Object.keys(fields).forEach(function (k) { row[k] = fields[k]; });
            return DB.put('parts', row).then(function () { return target; });
          });
        }
        fields.created_at = new Date().toISOString();
        return DB.put('parts', fields);
      });
    }).then(function (pid) {
      return link(lineId, pid).then(function () {
        return cascadeForward(lineId, pid);
      }).then(function (addedTo) {
        toast('Saved ' + display + (addedTo.length ? ' — also added to ' + addedTo.join(', ') : ''));
        history.back();
      });
    });
  }

  function link(lineId, partId) {
    return DB.byIndex('kit_line_parts', 'kit_line_id', Number(lineId)).then(function (links) {
      if (links.some(function (l) { return l.part_id === partId; })) return null;
      return DB.put('kit_line_parts', { kit_line_id: Number(lineId), part_id: partId,
                                        sort: links.length });
    });
  }

  /* Dad's rule: a part confirmed at one interval is needed at every LATER
     interval too — a 500hr service already covers everything a 250hr one
     does — but never backwards. Adding it at 1000hr says nothing about
     250/500/750, so this only ever walks forward from wherever he is. */
  function cascadeForward(lineId, partId) {
    return DB.get('kit_lines', Number(lineId)).then(function (line) {
      return DB.get('kits', line.kit_id).then(function (kit) {
        if (!kit || !kit.interval_hours) return [];
        return DB.byIndex('kits', 'model_id', kit.model_id).then(function (siblingKits) {
          var later = siblingKits.filter(function (k) {
            return k.interval_hours && k.interval_hours > kit.interval_hours;
          }).sort(function (a, b) { return a.interval_hours - b.interval_hours; });
          var addedTo = [];
          return later.reduce(function (chain, laterKit) {
            return chain.then(function () {
              return DB.byIndex('kit_lines', 'kit_id', laterKit.id).then(function (lines) {
                var match = lines.filter(function (l) { return l.slot === line.slot; })[0];
                if (!match) return null;
                return link(match.id, partId).then(function (result) {
                  if (result) addedTo.push(UI.kitName(laterKit));
                });
              });
            });
          }, Promise.resolve()).then(function () { return addedTo; });
        });
      });
    });
  }

  window.UI2 = { screenPart: screenPart, saveParticular: saveParticular,
                 link: link, cascadeForward: cascadeForward, money: money, toCents: toCents,
                 ensureDefaultAftermarketBrands: ensureDefaultAftermarketBrands };
})();

/* ---- cleanup, backup, menu, actions, router --------------------------- */
(function () {
  'use strict';

  var esc = UI.esc, render = UI.render, setHead = UI.setHead, toast = UI.toast;
  var go = UI.go, fail = UI.fail, plural = UI.plural;
  var app = document.getElementById('app');

  // ---------------------------------------------------------- quick add
  // Reachable from the "+" in the header on every screen, because dad needs
  // to add a machine, brand, kit or part number from wherever he happens to
  // be, not just from the one page that "obviously" owns that action.

  // Every machine gets exactly these four kits — fixed, not something dad
  // adds one at a time. Mirrors the intervals tools/build_seed.py seeds with.
  var SERVICE_INTERVALS = [250, 500, 750, 1000];

  /* The normal update path is passive: the service worker serves whatever
     is cached, then quietly re-fetches each file in the background for NEXT
     time — so an update only shows up after a full close and reopen, and
     sometimes needs that twice. This forces the same re-fetch immediately,
     on demand, then reloads once the fresh copies are actually in place.

     Deliberately does NOT rely on navigator.serviceWorker.register()/
     .update() — sw.js's own bytes rarely change between app updates (it's
     the files it lists that change), so that path would almost always
     report "no update" even when there genuinely is one. Talking straight
     to the Cache Storage API is what the fetch handler itself does, so it's
     the only check that actually reflects reality. Still degrades cleanly
     with no service worker at all (e.g. this dev sandbox) — the fetches
     with cache:'reload' refresh the browser's own HTTP cache regardless. */
  /* Shown on the Menu so "did this phone actually update?" has an answer.
     Bump it whenever something is shipped that needs checking on the phone. */
  var APP_VERSION = '2026-12-21 backup link';

  function checkForUpdate() {
    toast('Checking for updates…');
    var urls = ['./', 'index.html', 'css/app.css', 'js/db.js', 'js/seed.js',
                'js/backup.js', 'js/importer.js', 'js/ui.js', 'manifest.webmanifest',
                'seed/models.json'];
    var cachesReady = ('caches' in window)
      ? caches.keys().then(function (names) { return names[0]; })
      : Promise.resolve(null);

    cachesReady.then(function (cacheName) {
      var okCount = 0;
      return Promise.all(urls.map(function (u) {
        // ?nocache= makes the service worker step aside (see sw.js) — without it
        // the worker answers from its cache and "refreshing" just re-saves the
        // old file, then reloads into it.
        var bust = u + (u.indexOf('?') < 0 ? '?' : '&') + 'nocache=' + Date.now();
        return fetch(bust, { cache: 'reload' }).then(function (res) {
          if (!res.ok) return null;
          okCount += 1;
          return cacheName
            ? caches.open(cacheName).then(function (c) { return c.put(u, res.clone()); })
            : null;
        }).catch(function () { return null; });
      })).then(function () { return okCount; });
    }).then(function (okCount) {
      if (!okCount) { toast('No signal — try again once you’re connected.'); return; }
      toast('Up to date — reloading…');
      setTimeout(function () { location.reload(); }, 500);
    }).catch(function () {
      toast('Could not check for updates.');
    });
  }

  function findBrand(name) {
    var key = name.trim().toLowerCase();
    return DB.all('brands').then(function (brands) {
      return brands.filter(function (b) { return b.name.toLowerCase() === key; })[0] || null;
    });
  }

  /* Reuses an existing brand (any case) rather than creating a look-alike
     duplicate — 'kubota' typed against an existing 'Kubota' must not fork it. */
  function ensureBrand(name) {
    return findBrand(name).then(function (existing) {
      if (existing) return existing.name;
      return DB.put('brands', { name: name }).then(function () { return name; });
    });
  }

  function screenQuickAdd() {
    setHead('Add', '', true);
    render('<ul class="list">' +
      row('#/addmachine', 'Add a machine', 'A digger under a brand you already have') +
      row('#/addbrand', 'Add a brand', 'For a make you have not serviced before') +
      row('#/pickmachine', 'Add a part number', 'A filter number for a machine you have') +
      '</ul>');
    function row(href, title, meta) {
      return '<li><a class="row" href="' + href + '"><span class="grow">' +
        '<span class="title">' + title + '</span><span class="meta">' + meta + '</span></span>' +
        '<span class="chev">&rsaquo;</span></a></li>';
    }
  }

  function screenAddBrand() {
    setHead('Add a brand', 'New brand', true);
    render('<label for="brandname">Brand name</label>' +
      '<input id="brandname" type="text" autocomplete="off" autocapitalize="words" ' +
      'enterkeyhint="done">' +
      '<div class="btnrow" style="margin-top:1.25rem">' +
      '<button class="btn" data-act="save-brand">Save</button>' +
      '<button class="btn ghost" data-act="cancel">Cancel</button></div>');
    document.getElementById('brandname').focus();
  }

  function screenAddMachine() {
    setHead('Add a machine', 'New machine', true);
    return DB.all('brands').then(function (brands) {
      brands.sort(function (a, b) { return a.name.localeCompare(b.name); });
      var prefill = window.__prefillBrand || '';
      window.__prefillBrand = null;
      var options = brands.map(function (b) {
        return '<option value="' + esc(b.name) + '">';
      }).join('');
      render('<label for="mbrand">Brand</label>' +
        '<input id="mbrand" list="brandlist" type="text" autocomplete="off" ' +
        'autocapitalize="words" value="' + esc(prefill) + '">' +
        '<datalist id="brandlist">' + options + '</datalist>' +
        '<p class="muted small">Pick an existing brand, or type a new one.</p>' +
        '<label for="mname">Machine model</label>' +
        '<input id="mname" type="text" autocomplete="off" autocapitalize="characters" ' +
        'enterkeyhint="done">' +
        '<div class="btnrow" style="margin-top:1.25rem">' +
        '<button class="btn" data-act="save-machine">Save</button>' +
        '<button class="btn ghost" data-act="cancel">Cancel</button></div>');
      document.getElementById(prefill ? 'mname' : 'mbrand').focus();
    });
  }

  /* Lands on the machine's kit directly when it only has one (never happens
     now that every machine gets all four, but harmless if it ever does), or
     its model page to pick which of the four otherwise. */
  function screenPickMachine() {
    setHead('Add a part number', 'Pick a machine', true);
    return DB.all('models').then(function (models) {
      var live = models.filter(function (m) { return !m.hidden; });
      live.sort(function (a, b) { return a.display.localeCompare(b.display); });

      function pickRow(m) {
        return '<li><button class="row" data-act="pick-machine" ' +
          'data-model="' + m.id + '"><span class="grow"><span class="title">' +
          esc(m.display) + '</span><span class="meta">' + esc(m.brand) +
          '</span></span><span class="chev">&rsaquo;</span></button></li>';
      }

      render('<label for="pmfilter">Find a machine</label>' +
        '<input id="pmfilter" type="search" autocomplete="off" ' +
        'autocapitalize="characters" enterkeyhint="search">' +
        '<ul class="list" id="pmlist">' + live.map(pickRow).join('') + '</ul>' +
        '<p class="muted small">Machine not listed? ' +
        '<a href="#/addmachine">Add it first</a>.</p>');

      var input = document.getElementById('pmfilter');
      input.addEventListener('input', function () {
        var q = Seed.partKey(input.value);
        var list = document.getElementById('pmlist');
        list.innerHTML = live.filter(function (m) {
          if (!q) return true;
          if (m.key.indexOf(q) !== -1) return true;
          return (m.aliases || []).some(function (a) { return Seed.partKey(a).indexOf(q) !== -1; });
        }).map(pickRow).join('') ||
          '<li class="empty">Nothing matches &ldquo;' + esc(input.value) + '&rdquo;.</li>';
      });
    });
  }

  // -------------------------------------------------------------- cleanup
  function screenCleanup() {
    setHead('Tidy up', 'Fix names and brands', true);
    return Promise.all([DB.all('models'), DB.all('brands')]).then(function (res) {
      var models = res[0], brands = res[1];
      var names = brands.map(function (b) { return b.name; }).sort();
      var unassigned = models.filter(function (m) { return !m.hidden && m.brand === 'Unassigned'; });
      var hidden = models.filter(function (m) { return m.hidden; });
      var live = models.filter(function (m) { return !m.hidden; })
        .sort(function (a, b) { return a.display.localeCompare(b.display); });

      var html = '<div class="note small">Changes here only affect this app.</div>';

      html += '<h3>Machines with no brand (' + unassigned.length + ')</h3>';
      html += unassigned.length ? '<ul class="list">' + unassigned.map(function (m) {
        return '<li class="row"><span class="grow"><span class="title">' + esc(m.display) +
          '</span></span>' + brandSelect(m, names) + '</li>';
      }).join('') + '</ul>' : '<p class="muted small">All sorted.</p>';

      html += '<h3>Hidden rows (' + hidden.length + ')</h3>' +
        '<p class="muted small">These didn\u2019t look like real machines. ' +
        'Bring one back if it should be here.</p>';
      html += hidden.length ? '<ul class="list">' + hidden.map(function (m) {
        return '<li class="row"><span class="grow"><span class="title">' + esc(m.display) +
          '</span><span class="meta">' + esc(m.hidden_reason || '') + '</span></span>' +
          '<button class="btn ghost" data-act="unhide" data-model="' + m.id + '">Restore</button></li>';
      }).join('') + '</ul>' : '<p class="muted small">None.</p>';

      html += '<h3>All machines (' + live.length + ')</h3>' +
        '<p class="muted small">Rename one, move it to another brand, or merge two ' +
        'that are the same machine.</p><ul class="list">';
      live.forEach(function (m) {
        html += '<li class="row"><span class="grow"><span class="title">' + esc(m.display) +
          '</span><span class="meta">' + esc(m.brand) + '</span></span>' +
          '<button class="btn ghost" data-act="edit-model" data-model="' + m.id + '">Edit</button>' +
          '<button class="iconbtn" data-act="del-model" data-model="' + m.id + '" ' +
            'aria-label="Delete ' + esc(m.display) + '">&#128465;</button></li>';
      });
      html += '</ul>';
      render(html);
    });
  }

  function brandSelect(model, names) {
    var opts = names.map(function (n) {
      return '<option value="' + esc(n) + '"' + (n === model.brand ? ' selected' : '') +
             '>' + esc(n) + '</option>';
    }).join('');
    return '<select data-act="set-brand" data-model="' + model.id + '" ' +
           'style="max-width:12rem" aria-label="Brand for ' + esc(model.display) + '">' +
           opts + '</select>';
  }

  function screenEditModel(id) {
    id = Number(id);
    return Promise.all([DB.get('models', id), DB.all('models'), DB.all('brands')])
      .then(function (res) {
        var model = res[0], all = res[1], brands = res[2];
        if (!model) return render('<p class="empty">Gone.</p>');
        setHead(model.display, 'Edit machine', true);
        var others = all.filter(function (m) { return m.id !== id && !m.hidden; })
          .sort(function (a, b) { return a.display.localeCompare(b.display); });

        var html = '<label for="disp">Name</label>' +
          '<input id="disp" type="text" value="' + esc(model.display) + '">' +
          '<label for="brand">Brand</label><select id="brand">' +
          brands.map(function (b) {
            return '<option' + (b.name === model.brand ? ' selected' : '') + '>' + esc(b.name) + '</option>';
          }).join('') + '</select>' +
          '<div class="btnrow" style="margin-top:1rem">' +
          '<button class="btn" data-act="save-model" data-model="' + id + '">Save</button>' +
          '<button class="btn ghost" data-act="cancel">Cancel</button></div>';

        if (model.aliases && model.aliases.length) {
          html += '<h3>Written as</h3><p class="muted small">' +
                  esc(model.aliases.join(', ')) + '</p>';
        }

        html += '<h3>Merge into another machine</h3>' +
          '<p class="muted small">Use this when the same digger ended up listed twice. ' +
          'Its service kits move across and this entry disappears.</p>' +
          '<select id="mergeinto"><option value="">Choose a machine…</option>' +
          others.map(function (m) {
            return '<option value="' + m.id + '">' + esc(m.display) + ' (' + esc(m.brand) + ')</option>';
          }).join('') + '</select>' +
          '<div class="btnrow" style="margin-top:.75rem">' +
          '<button class="btn danger" data-act="merge-model" data-model="' + id + '">Merge</button></div>' +
          '<h3>Remove</h3>' +
          '<p class="muted small">Hide keeps it, just out of the lists. Delete removes ' +
          'it and its service kits for good \u2014 use it for a genuine duplicate.</p>' +
          '<div class="btnrow">' +
          '<button class="btn danger" data-act="hide-model" data-model="' + id + '">Hide this machine</button>' +
          '<button class="btn danger" data-act="del-model" data-model="' + id + '">Delete this machine</button></div>';
        render(html);
      });
  }

  // Copies a set of kit_line_parts links onto a different line, in order.
  function copyAllLinks(links, toLineId) {
    return links.reduce(function (chain, l, i) {
      return chain.then(function () {
        return DB.put('kit_line_parts', { kit_line_id: toLineId, part_id: l.part_id, sort: i });
      });
    }, Promise.resolve());
  }

  // Deletes a kit and everything hanging off it (its filter positions and
  // whatever part numbers are attached to them).
  function deleteKitCascade(kitId) {
    return DB.byIndex('kit_lines', 'kit_id', kitId).then(function (lines) {
      return lines.reduce(function (chain, l) {
        return chain.then(function () {
          return DB.byIndex('kit_line_parts', 'kit_line_id', l.id).then(function (links) {
            return links.reduce(function (c, k) {
              return c.then(function () { return DB.del('kit_line_parts', k.id); });
            }, Promise.resolve());
          }).then(function () { return DB.del('kit_lines', l.id); });
        });
      }, Promise.resolve());
    }).then(function () { return DB.del('kits', kitId); });
  }

  function deleteModelCascade(modelId) {
    return DB.byIndex('kits', 'model_id', modelId).then(function (kits) {
      return kits.reduce(function (chain, kit) {
        return chain.then(function () { return deleteKitCascade(kit.id); });
      }, Promise.resolve());
    }).then(function () { return DB.del('models', modelId); });
  }

  function countModelParts(modelId) {
    return DB.byIndex('kits', 'model_id', modelId).then(function (kits) {
      return Promise.all(kits.map(function (kit) {
        return DB.byIndex('kit_lines', 'kit_id', kit.id).then(function (lines) {
          return Promise.all(lines.map(function (l) {
            return DB.byIndex('kit_line_parts', 'kit_line_id', l.id);
          }));
        });
      }));
    }).then(function (nested) {
      var n = 0;
      nested.forEach(function (lineSets) { lineSets.forEach(function (s) { n += s.length; }); });
      return n;
    });
  }

  /* Every machine has the same four fixed kits (250/500/750/1000 hours), so a
     merge lines them up by interval and folds part numbers across the same
     way "copy from another machine" does: fill what's empty, never touch
     what's already filled. The source's kits are then deleted, not
     reparented — reparenting would leave the target with eight kits. */
  function mergeModels(sourceId, targetId) {
    return Promise.all([DB.get('models', sourceId), DB.get('models', targetId)])
      .then(function (res) {
        var source = res[0], target = res[1];
        if (!source || !target) throw new Error('One of those machines is gone.');
        return DB.byIndex('kits', 'model_id', sourceId).then(function (srcKits) {
          return DB.byIndex('kits', 'model_id', targetId).then(function (dstKits) {
            return srcKits.reduce(function (chain, srcKit) {
              return chain.then(function () {
                var dstKit = dstKits.filter(function (k) {
                  return k.interval_hours === srcKit.interval_hours;
                })[0];
                if (!dstKit) {
                  // Target is missing this interval outright — just move the
                  // kit across rather than losing it.
                  srcKit.model_id = targetId;
                  return DB.put('kits', srcKit);
                }
                return DB.byIndex('kit_lines', 'kit_id', srcKit.id).then(function (srcLines) {
                  return DB.byIndex('kit_lines', 'kit_id', dstKit.id).then(function (dstLines) {
                    var bySlot = {};
                    dstLines.forEach(function (l) { bySlot[l.slot] = l; });
                    return srcLines.reduce(function (c, srcLine, i) {
                      return c.then(function () {
                        return DB.byIndex('kit_line_parts', 'kit_line_id', srcLine.id).then(function (srcLinks) {
                          var dstLine = bySlot[srcLine.slot];
                          if (!dstLine) {
                            return DB.put('kit_lines', { kit_id: dstKit.id, slot: srcLine.slot,
                                                         qty: srcLine.qty || 1, sort: dstLines.length + i,
                                                         notes: null })
                              .then(function (newLineId) { return copyAllLinks(srcLinks, newLineId); });
                          }
                          if (!srcLinks.length) return null;
                          return DB.byIndex('kit_line_parts', 'kit_line_id', dstLine.id).then(function (existing) {
                            if (existing.length) return null;
                            return copyAllLinks(srcLinks, dstLine.id);
                          });
                        });
                      });
                    }, Promise.resolve());
                  }).then(function () { return deleteKitCascade(srcKit.id); });
                });
              });
            }, Promise.resolve());
          });
        }).then(function () {
          target.aliases = (target.aliases || []).concat(source.aliases || [])
            .filter(function (v, i, a) { return a.indexOf(v) === i; });
          target.machine_count = (target.machine_count || 0) + (source.machine_count || 0);
          target.invoice_count = (target.invoice_count || 0) + (source.invoice_count || 0);
          return DB.put('models', target);
        }).then(function () {
          return DB.byIndex('machines', 'model_key', source.key).then(function (ms) {
            return ms.reduce(function (chain, m) {
              return chain.then(function () { m.model_key = target.key; return DB.put('machines', m); });
            }, Promise.resolve());
          });
        }).then(function () { return DB.del('models', sourceId); })
          .then(function () { return target; });
      });
  }

  // --------------------------------------------------------------- backup
  function screenBackup() {
    setHead('Backup', 'Keep a copy off the phone', true);
    return Promise.all([DB.count('parts'), DB.count('models'), DB.meta('last_backup_at'),
                        DB.meta('seed_generated_at')]).then(function (r) {
      var parts = r[0], models = r[1], last = r[2], seeded = r[3];
      var html = '<div class="note' + (parts && !last ? ' warn' : '') + '">' +
        '<b>' + plural(parts, 'part number') + '</b> saved on this phone, across ' +
        plural(models, 'machine') + '.<br>' +
        (last ? 'Last backup: ' + esc(new Date(last).toLocaleString())
              : 'You have never made a backup.') + '</div>';
      if (parts && !last) {
        html += '<div class="note warn"><b>This phone holds the only copy.</b> ' +
          'If it is lost or wiped, every part number goes with it. Save a backup ' +
          'to Drive or email it to yourself.</div>';
      }
      html += '<div class="btnrow">' +
        '<button class="btn wide" data-act="export">Save a backup file</button></div>' +
        '<div id="exportready"></div>' +
        '<h3>Working from two devices?</h3>' +
        '<p class="muted small">Save a backup on whichever device was used most ' +
        'recently, then merge that file into the other one. Adds anything new and ' +
        'updates a part number if the file’s copy is newer — never deletes ' +
        'anything, so it’s safe to merge either direction, either order.</p>' +
        '<input type="file" id="mergefile" accept="application/json,.json">' +
        '<p class="muted small">Or, if the backup was copied as text instead of saved as a ' +
        'file, paste it here and leave the file boxes empty:</p>' +
        '<textarea id="pastebackup" rows="3" style="width:100%"></textarea>' +
        '<div class="btnrow" style="margin-top:.75rem">' +
        '<button class="btn wide" data-act="merge-restore">Merge that file in</button></div>' +
        '<h3>Restore</h3>' +
        '<p class="muted small">Loading a backup <b>replaces everything</b> on this ' +
        'phone with what is in the file — use this to set up a new phone from ' +
        'an old backup, not for keeping two devices in sync.</p>' +
        '<input type="file" id="restore" accept="application/json,.json">' +
        '<div class="btnrow" style="margin-top:.75rem">' +
        '<button class="btn danger" data-act="import">Restore from that file</button></div>' +
        '<h3>Machine list</h3><p class="muted small">The brands and machines are ' +
        'built into the app, so they are not affected by this backup.</p>';
      render(html);
    });
  }

  // --------------------------------------------------------------- import
  /* Used when starting a download from script is ignored (Samsung Internet):
     a real link he taps himself always counts as a deliberate download, and
     the text copy needs no file handling at all. */
  function showExportReady(r) {
    var host = document.getElementById('exportready');
    if (!host || !r.blob) return;
    window.__backupText = r.text;
    var url = URL.createObjectURL(r.blob);
    host.innerHTML = '<div class="note"><b>If no download appeared, use one of these:</b></div>' +
      '<div class="btnrow"><a class="btn wide" id="savelink" href="' + url + '" download="' +
      esc(r.name) + '">Tap here to save ' + esc(r.name) + '</a></div>' +
      '<div class="btnrow" style="margin-top:.75rem">' +
      '<button class="btn wide" data-act="copy-backup">Copy backup as text</button></div>';
  }

  /* A backup can arrive as a chosen file or as pasted text. */
  function readBackupInput(fileInputId) {
    var input = document.getElementById(fileInputId);
    if (input && input.files && input.files[0]) return Backup.readFile(input.files[0]);
    var paste = document.getElementById('pastebackup');
    var text = paste ? paste.value.trim() : '';
    if (!text) return Promise.resolve(null);
    try { return Promise.resolve(JSON.parse(text)); }
    catch (e) { return Promise.reject(new Error('That pasted text is not a complete backup.')); }
  }

  function screenImport() {
    setHead('Import parts', 'Load numbers from scanned notes', true);
    render(
      '<div class="note">Pick a staging file prepared from dad’s scanned ' +
      'notes. Checking it writes nothing — it only reports what would ' +
      'happen. Nothing is saved until you tap Import.</div>' +
      '<input type="file" id="importfile" accept="application/json,.json">' +
      '<div class="btnrow" style="margin-top:.75rem">' +
      '<button class="btn wide" data-act="preview-import">Check the file</button></div>' +
      '<div id="importreport"></div>'
    );
  }

  function importReportHtml(report, committed) {
    var s = report.summary;
    var lines = [];
    // plural() pluralizes by appending 's' to the noun, so the noun and any
    // trailing verb phrase must stay separate — 'to add' must never be
    // inside the pluralized label or it becomes 'to adds'.
    function line(n, noun, suffix) {
      if (!n) return;
      lines.push('<li>' + plural(n, noun) + (suffix ? ' ' + suffix : '') + '</li>');
    }
    if (committed) {
      line(s.added, 'part number', 'added');
      line(s.models_created, 'new machine', 'created');
      line(s.slots_created, 'new filter position', 'created');
    } else {
      line((s.would_add_new_part || 0) + (s.would_link_existing_part || 0), 'part number', 'to add');
      line(s.models_created, 'new machine', 'to create');
      line(s.slots_created, 'new filter position', 'to create');
    }
    line(s.already_linked, 'part number', 'already saved — left alone');
    line(s.unmatched_model, 'row', 'skipped — machine not found');
    line(s.bad_row, 'row', 'skipped — missing model, slot or part number');
    var html = '<div class="note"><b>' + plural(s.total, 'row') + ' in the file.</b>' +
      (lines.length ? '<ul class="list">' + lines.join('') + '</ul>' : '') + '</div>';

    var conflicts = report.results.filter(function (r) { return r.status === 'genuine_conflict'; });
    if (conflicts.length) {
      html += '<h3>Needs a look</h3><div class="note warn">' +
        plural(conflicts.length, 'position') + ' already ' +
        (conflicts.length === 1 ? 'has' : 'have') + ' a different genuine number saved — ' +
        'these were left alone rather than guessed at.<ul class="list">' +
        conflicts.map(function (r) {
          return '<li>' + esc(r.model) + ' — ' + esc(r.row.slot) + ': has ' +
            esc(r.existing) + ', file says ' + esc(r.row.part_number) + '</li>';
        }).join('') + '</ul></div>';
    }

    if (!committed && s.total) {
      html += '<div class="btnrow" style="margin-top:.75rem">' +
        '<button class="btn wide" data-act="commit-import">Import</button></div>';
    }
    return html;
  }

  function screenMenu() {
    setHead('Menu', '', true);
    var size = currentSize();
    render('<h3>Text size</h3>' +
      '<div class="sizebtns" role="group" aria-label="Text size">' +
      [1, 2, 3].map(function (n) {
        return '<button data-size="' + n + '" aria-pressed="' +
          (String(n) === String(size)) + '">A</button>';
      }).join('') + '</div>' +
      '<p class="muted small">This is on top of your phone&rsquo;s own text size ' +
      'setting, so it can go bigger still.</p>' +
      '<h3>Go to</h3>' +
      '<ul class="list">' +
      row('#/', 'Machines', 'Browse by brand') +
      row('#/quickadd', 'Add', 'New machine, brand, kit or part number') +
      row('#/cleanup', 'Tidy up', 'Fix names, brands and duplicates') +
      row('#/backup', 'Backup', 'Save or restore your part numbers') +
      row('#/import', 'Import parts', 'Load part numbers from scanned notes') +
      '</ul>' +
      '<h3>Updates</h3><ul class="list"><li>' +
      '<button class="row" data-act="check-update"><span class="grow">' +
      '<span class="title">Check for updates</span>' +
      '<span class="meta">Get the latest version right now, instead of ' +
      'waiting for it to catch up on its own</span></span>' +
      '<span class="chev">&rsaquo;</span></button></li></ul>' +
      '<p class="muted small">Version: ' + esc(APP_VERSION) + '</p>');
    function row(href, title, meta) {
      return '<li><a class="row" href="' + href + '"><span class="grow">' +
        '<span class="title">' + title + '</span><span class="meta">' + meta + '</span></span>' +
        '<span class="chev">&rsaquo;</span></a></li>';
    }
  }

  // -------------------------------------------------------------- actions
  var ACTIONS = {
    copy: function (el) {
      var text = el.getAttribute('data-num');
      var done = function () { toast('Copied ' + text); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { toast(text); });
      } else { toast(text); }
    },
    cancel: function () { history.back(); },
    'check-update': function () { checkForUpdate(); },
    'add-part': function (el) { go('#/part/' + el.getAttribute('data-line')); },
    'edit-part': function (el) {
      go('#/part/' + el.getAttribute('data-line') + '/' + el.getAttribute('data-part'));
    },
    'save-part': function (el) {
      UI2.saveParticular(el.getAttribute('data-line'), el.getAttribute('data-part')).catch(fail);
    },
    'link-existing': function (el) {
      var lineId = el.getAttribute('data-line'), partId = Number(el.getAttribute('data-part'));
      UI2.link(lineId, partId).then(function () {
        return UI2.cascadeForward(lineId, partId);
      }).then(function (addedTo) {
        toast('Added' + (addedTo.length ? ' — also to ' + addedTo.join(', ') : ''));
        history.back();
      }).catch(fail);
    },
    unlink: function (el) {
      DB.del('kit_line_parts', Number(el.getAttribute('data-link')))
        .then(function () { toast('Removed'); route(); }).catch(fail);
    },
    'save-brand': function () {
      var input = document.getElementById('brandname');
      var name = (input.value || '').trim();
      if (!name) { toast('Type a brand name first.'); return; }
      findBrand(name).then(function (existing) {
        if (existing) {
          toast('You already have that brand.');
          go('#/brand/' + encodeURIComponent(existing.name));
          return null;
        }
        return DB.put('brands', { name: name }).then(function () {
          toast('Added ' + name);
          // Straight on to its first machine — an empty brand with nothing
          // under it is a dead end he'd have to remember to come back to.
          window.__prefillBrand = name;
          go('#/addmachine');
        });
      }).catch(fail);
    },
    'save-machine': function () {
      var brandName = (document.getElementById('mbrand').value || '').trim() || 'Unassigned';
      var display = (document.getElementById('mname').value || '').trim();
      if (!display) { toast('Type the machine model.'); return; }
      var key = Seed.partKey(display);
      if (!key) { toast('Type the machine model.'); return; }
      DB.oneByIndex('models', 'key', key).then(function (existing) {
        if (existing) {
          toast('That machine is already on file.');
          go('#/model/' + encodeURIComponent(existing.key));
          return;
        }
        return ensureBrand(brandName).then(function (brand) {
          return DB.put('models', {
            key: key, brand: brand, display: display, aliases: [display],
            machine_count: 0, invoice_count: 0, hidden: 0, hidden_reason: null,
            brand_locked: 1, source: 'manual'
          });
        }).then(function (modelId) {
          // Every machine gets the same four kits, matching a seeded one.
          return SERVICE_INTERVALS.reduce(function (chain, hours, i) {
            return chain.then(function () {
              return DB.put('kits', { model_id: modelId, label: hours + ' hours',
                                      interval_hours: hours, sort: i });
            });
          }, Promise.resolve());
        }).then(function () {
          toast('Added ' + display);
          go('#/model/' + encodeURIComponent(key));
        });
      }).catch(fail);
    },
    'pick-machine': function (el) {
      var modelId = Number(el.getAttribute('data-model'));
      DB.byIndex('kits', 'model_id', modelId).then(function (kits) {
        if (kits.length === 1) { go('#/kit/' + kits[0].id); return; }
        return DB.get('models', modelId).then(function (m) {
          go('#/model/' + encodeURIComponent(m.key));
        });
      }).catch(fail);
    },
    'add-slot': function (el) {
      var kitId = Number(el.getAttribute('data-kit'));
      var name = prompt('Which filter position? e.g. Engine oil filter');
      if (!name) return;
      DB.byIndex('kit_lines', 'kit_id', kitId).then(function (lines) {
        return DB.put('kit_lines', { kit_id: kitId, slot: name.trim(), qty: 1,
                                     sort: lines.length, notes: null });
      }).then(function () { route(); }).catch(fail);
    },
    'del-slot': function (el) {
      var lineId = Number(el.getAttribute('data-line'));
      DB.get('kit_lines', lineId).then(function (line) {
        var kitId = line ? line.kit_id : null;
        return UI.partsForLine(lineId).then(function (parts) {
          var warn = parts.length
            ? 'This position holds ' + plural(parts.length, 'part number') + '. Remove it anyway?'
            : 'Remove this filter position?';
          if (!confirm(warn)) return null;
          return DB.byIndex('kit_line_parts', 'kit_line_id', lineId).then(function (links) {
            return links.reduce(function (c, l) {
              return c.then(function () { return DB.del('kit_line_parts', l.id); });
            }, Promise.resolve());
          }).then(function () { return DB.del('kit_lines', lineId); })
            // The page we were showing (this position) no longer exists —
            // route() would try to re-render it, so go back to the kit's
            // category list instead.
            .then(function () { toast('Removed'); go('#/kit/' + kitId); });
        });
      }).catch(fail);
    },

    'copy-kit': function (el) {
      var kitId = Number(el.getAttribute('data-kit'));
      go('#/copy/' + kitId);
    },
    'save-oil': function (el) {
      var id = Number(el.getAttribute('data-model'));
      DB.get('models', id).then(function (m) {
        UI.OIL_FIELDS.forEach(function (f) {
          var input = document.getElementById(f.key);
          m[f.key] = input ? input.value.trim() : m[f.key];
        });
        return DB.put('models', m).then(function () { return m.key; });
      }).then(function (key) {
        toast('Saved');
        go('#/model/' + encodeURIComponent(key));
      }).catch(fail);
    },
    'copy-oil': function (el) {
      go('#/copyoil/' + el.getAttribute('data-model'));
    },
    'do-copy-oil': function (el) {
      var modelId = Number(el.getAttribute('data-model'));
      var sourceId = Number(el.getAttribute('data-source'));
      Promise.all([DB.get('models', modelId), DB.get('models', sourceId)]).then(function (res) {
        var target = res[0], source = res[1];
        var filled = 0;
        UI.OIL_FIELDS.forEach(function (f) {
          if (!target[f.key] && source[f.key]) { target[f.key] = source[f.key]; filled += 1; }
        });
        if (!filled) { toast('Nothing new to copy.'); go('#/oil/' + modelId); return; }
        return DB.put('models', target).then(function () {
          toast('Copied ' + plural(filled, 'value'));
          go('#/oil/' + modelId);
        });
      }).catch(fail);
    },
    'set-brand': function (el) {
      var id = Number(el.getAttribute('data-model'));
      DB.get('models', id).then(function (m) {
        m.brand = el.value; m.brand_locked = 1;
        return DB.put('models', m);
      }).then(function () { toast('Moved to ' + el.value); }).catch(fail);
    },
    unhide: function (el) {
      var id = Number(el.getAttribute('data-model'));
      DB.get('models', id).then(function (m) {
        m.hidden = 0; m.hidden_reason = null; return DB.put('models', m);
      }).then(function () { toast('Restored'); route(); }).catch(fail);
    },
    'hide-model': function (el) {
      var id = Number(el.getAttribute('data-model'));
      if (!confirm('Hide this machine from the lists?')) return;
      DB.get('models', id).then(function (m) {
        m.hidden = 1; m.hidden_reason = 'hidden by hand'; return DB.put('models', m);
      }).then(function () { toast('Hidden'); go('#/cleanup'); }).catch(fail);
    },
    'del-model': function (el) {
      var id = Number(el.getAttribute('data-model'));
      DB.get('models', id).then(function (m) {
        if (!m) return;
        return countModelParts(id).then(function (n) {
          var warn = n
            ? 'Delete ' + m.display + '? It holds ' + plural(n, 'part number') +
              ' \u2014 they will be deleted too. This cannot be undone.'
            : 'Delete ' + m.display + '? This cannot be undone.';
          if (!confirm(warn)) return;
          return deleteModelCascade(id).then(function () {
            toast('Deleted ' + m.display);
            go('#/cleanup');
          });
        });
      }).catch(fail);
    },
    'edit-model': function (el) { go('#/editmodel/' + el.getAttribute('data-model')); },
    'save-model': function (el) {
      var id = Number(el.getAttribute('data-model'));
      var disp = document.getElementById('disp').value.trim();
      var brand = document.getElementById('brand').value;
      if (!disp) { toast('Give it a name.'); return; }
      DB.get('models', id).then(function (m) {
        m.display = disp;
        if (m.brand !== brand) { m.brand = brand; m.brand_locked = 1; }
        return DB.put('models', m);
      }).then(function () { toast('Saved'); go('#/cleanup'); }).catch(fail);
    },
    'merge-model': function (el) {
      var id = Number(el.getAttribute('data-model'));
      var target = Number(document.getElementById('mergeinto').value);
      if (!target) { toast('Pick a machine to merge into.'); return; }
      if (!confirm('Merge these two machines? This cannot be undone.')) return;
      mergeModels(id, target).then(function (t) {
        toast('Merged into ' + t.display); go('#/cleanup');
      }).catch(fail);
    },
    export: function () {
      Backup.download().then(function (r) {
        if (r.cancelled) { toast('Backup not saved — you closed the share window.'); return; }
        return DB.meta('last_backup_at', new Date().toISOString()).then(function () {
          toast(r.shared ? 'Backup shared'
            : 'Download may have started — if not, use the buttons below.');
          screenBackup().then(function () { if (!r.shared) showExportReady(r); });
        });
      }).catch(fail);
    },
    import: function () {
      readBackupInput('restore').then(function (payload) {
        if (!payload) { toast('Choose a backup file, or paste the backup text, first.'); return; }
        if (!confirm('Replace everything on this phone with that backup?')) return;
        return Backup.importAll(payload)
          .then(function (r) { toast('Restored ' + plural(r.rows, 'row')); go('#/'); });
      }).catch(function (e) { toast(e.message); });
    },
    'copy-backup': function () {
      var text = window.__backupText || '';
      if (!text) { toast('Save a backup file first.'); return; }
      function showBox() {
        var host = document.getElementById('exportready');
        if (!host) return;
        host.insertAdjacentHTML('beforeend',
          '<p class="muted small">Copying didn’t work automatically. Press and hold in the box, ' +
          'choose <b>Select all</b>, then <b>Copy</b>:</p>' +
          '<textarea id="backuptext" readonly rows="6" style="width:100%"></textarea>');
        var box = document.getElementById('backuptext');
        box.value = text; box.focus(); box.select();
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          toast('Copied ' + text.length + ' characters. Paste it into an email to yourself.');
        }, showBox);
      } else { showBox(); }
    },
    'merge-restore': function () {
      readBackupInput('mergefile').then(function (payload) {
        if (!payload) { toast('Choose a backup file, or paste the backup text, first.'); return null; }
        return Backup.mergeAll(payload);
      }).then(function (s) {
        if (!s) return;
        var bits = [];
        function bit(n, label) { if (n) bits.push(plural(n, label)); }
        bit(s.models_added, 'new machine');
        bit(s.kits_added, 'new kit');
        bit(s.slots_added, 'new filter position');
        bit(s.parts_added, 'new part number');
        bit(s.parts_updated, 'part number updated');
        bit(s.links_added, 'number linked');
        toast(bits.length ? 'Merged: ' + bits.join(', ') : 'Nothing new to merge.');
        go('#/');
      }).catch(function (e) { toast(e.message); });
    },
    'preview-import': function () {
      var input = document.getElementById('importfile');
      if (!input.files || !input.files[0]) { toast('Choose a file first.'); return; }
      Backup.readFile(input.files[0]).then(function (payload) {
        var rows = Array.isArray(payload) ? payload : (payload.rows || []);
        window.__importRows = rows;
        return Importer.run(rows, { commit: false });
      }).then(function (r) {
        document.getElementById('importreport').innerHTML = importReportHtml(r, false);
      }).catch(function (e) { toast(e.message); });
    },
    'commit-import': function () {
      var rows = window.__importRows || [];
      if (!rows.length) { toast('Check the file first.'); return; }
      if (!confirm('Write ' + plural(rows.length, 'row') + ' into the app? This cannot be undone.')) return;
      Importer.run(rows, { commit: true }).then(function (r) {
        document.getElementById('importreport').innerHTML = importReportHtml(r, true);
        toast('Import complete');
      }).catch(function (e) { toast(e.message); });
    }
  };

  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || el.tagName === 'SELECT') return;
    var fn = ACTIONS[el.getAttribute('data-act')];
    if (!fn) return;
    e.preventDefault();
    fn(el);
  });
  app.addEventListener('change', function (e) {
    var el = e.target.closest('select[data-act]');
    if (el && ACTIONS[el.getAttribute('data-act')]) ACTIONS[el.getAttribute('data-act')](el);
  });
  app.addEventListener('click', function (e) {
    var seg = e.target.closest('.seg button');
    if (!seg) return;
    Array.prototype.forEach.call(seg.parentNode.children, function (b) {
      b.setAttribute('aria-pressed', String(b === seg));
    });
  });

  // ---------------------------------------------------- copy-from-another
  function screenCopy(kitId) {
    kitId = Number(kitId);
    return DB.get('kits', kitId).then(function (destKit) {
      setHead('Copy filters', 'From another machine', true);
      return DB.all('models').then(function (models) {
        var live = models.filter(function (m) { return !m.hidden; })
          .sort(function (a, b) { return a.display.localeCompare(b.display); });
        var interval = destKit && destKit.interval_hours
          ? destKit.interval_hours + ' hours' : 'this';
        render('<p class="muted">Pick a machine to copy its ' + esc(interval) +
          ' filter positions and part numbers from \u2014 the same interval on ' +
          'that machine. Positions you have already filled in are left alone.</p>' +
          '<ul class="list">' + live.map(function (m) {
            return '<li><button class="row" data-act="do-copy" data-kit="' + kitId +
              '" data-model="' + m.id + '"><span class="grow"><span class="title">' +
              esc(m.display) + '</span><span class="meta">' + esc(m.brand) + '</span></span>' +
              '<span class="chev">&rsaquo;</span></button></li>';
          }).join('') + '</ul>');
      });
    });
  }

  /* Copy filter positions AND their part numbers from another machine's
     SAME-INTERVAL kit — a 500 hours kit only ever copies from another
     machine's 500 hours kit, never a different interval.

     Machines are usually scaffolded with the same slots, so matching only on
     missing slots would copy nothing useful — the numbers are the whole
     point. So: a slot the target doesn't have is created with its numbers; a
     slot it has but hasn't filled in yet receives the numbers; a slot that
     already holds numbers is left completely alone. */
  ACTIONS['do-copy'] = function (el) {
    var kitId = Number(el.getAttribute('data-kit'));
    var modelId = Number(el.getAttribute('data-model'));
    var made = 0, filled = 0;

    DB.get('kits', kitId).then(function (destKit) {
      return DB.byIndex('kits', 'model_id', modelId).then(function (kits) {
        if (!kits.length) throw new Error('That machine has no kits to copy.');
        var srcKit = kits.filter(function (k) {
          return k.interval_hours === (destKit && destKit.interval_hours);
        })[0] || kits[0];
        return DB.byIndex('kit_lines', 'kit_id', srcKit.id);
      });
    }).then(function (srcLines) {
      return DB.byIndex('kit_lines', 'kit_id', kitId).then(function (mine) {
        var bySlot = {};
        mine.forEach(function (l) { bySlot[l.slot] = l; });

        return srcLines.reduce(function (chain, l, i) {
          return chain.then(function () {
            return DB.byIndex('kit_line_parts', 'kit_line_id', l.id).then(function (srcLinks) {
              var target = bySlot[l.slot];
              if (!target) {
                return DB.put('kit_lines', { kit_id: kitId, slot: l.slot, qty: l.qty || 1,
                                             sort: mine.length + i, notes: null })
                  .then(function (newLineId) {
                    made += 1;
                    return copyAllLinks(srcLinks, newLineId).then(function () { filled += srcLinks.length; });
                  });
              }
              if (!srcLinks.length) return null;
              // Only fill a position that is still empty; never overwrite.
              return DB.byIndex('kit_line_parts', 'kit_line_id', target.id).then(function (existing) {
                if (existing.length) return null;
                return copyAllLinks(srcLinks, target.id).then(function () { filled += srcLinks.length; });
              });
            });
          });
        }, Promise.resolve());
      });
    }).then(function () {
      if (!made && !filled) toast('Nothing new to copy.');
      else toast('Copied ' + plural(filled, 'part number') +
                 (made ? ' and ' + plural(made, 'new position') : ''));
      go('#/kit/' + kitId);
    }).catch(fail);
  };

  // --------------------------------------------------------------- router
  // Which of the three bottom tabs a route belongs to, for highlighting.
  // Kit/part/copy screens are always reached by browsing from Home (whether
  // that browsing started at the brand grid or partway through the Add
  // flow), so they read as "Home" here — matches how a tab bar normally
  // behaves elsewhere (e.g. a video reached from Home keeps Home lit up).
  var TAB_ROUTES = {
    '': 'home', brand: 'home', model: 'home', kit: 'home', slot: 'home',
    part: 'home', copy: 'home', oil: 'home', copyoil: 'home',
    quickadd: 'add', addbrand: 'add', addmachine: 'add', pickmachine: 'add'
  };

  function updateTabbar(section) {
    var tab = TAB_ROUTES[section];
    Array.prototype.forEach.call(document.querySelectorAll('#tabbar .tab'), function (a) {
      if (a.getAttribute('data-tab') === tab) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  function route() {
    var hash = location.hash.slice(1) || '/';
    var p = hash.split('/').filter(function (s) { return s !== ''; });
    var run;
    if (!p.length)                 run = UI.screenBrands();
    else if (p[0] === 'brand')     run = UI.screenBrand(decodeURIComponent(p[1] || ''));
    else if (p[0] === 'model')     run = UI.screenModel(decodeURIComponent(p[1] || ''));
    else if (p[0] === 'kit')       run = UI.screenKit(p[1]);
    else if (p[0] === 'slot')      run = UI.screenSlot(p[1]);
    else if (p[0] === 'part')      run = UI2.screenPart(p[1], p[2]);
    else if (p[0] === 'oil')       run = UI.screenOil(p[1]);
    else if (p[0] === 'copyoil')   run = UI.screenCopyOil(p[1]);
    else if (p[0] === 'cleanup')   run = screenCleanup();
    else if (p[0] === 'editmodel') run = screenEditModel(p[1]);
    else if (p[0] === 'backup')    run = screenBackup();
    else if (p[0] === 'import')    run = screenImport();
    else if (p[0] === 'menu')      run = screenMenu();
    else if (p[0] === 'copy')      run = screenCopy(p[1]);
    else if (p[0] === 'quickadd')  run = screenQuickAdd();
    else if (p[0] === 'addbrand')  run = screenAddBrand();
    else if (p[0] === 'addmachine') run = screenAddMachine();
    else if (p[0] === 'pickmachine') run = screenPickMachine();
    else                           run = UI.screenBrands();
    updateTabbar(p.length ? p[0] : '');
    Promise.resolve(run).catch(fail);
  }

  window.addEventListener('hashchange', route);
  document.getElementById('back').addEventListener('click', function () { history.back(); });
  document.getElementById('quickadd').addEventListener('click', function () { go('#/quickadd'); });
  document.getElementById('menu').addEventListener('click', function () { go('#/menu'); });

  // ----------------------------------------------------------------- init
  var SIZE_KEY = 'dms-parts-size';
  function currentSize() {
    try { return localStorage.getItem(SIZE_KEY) || 1; } catch (e) { return 1; }
  }
  function applySize(n) {
    document.documentElement.className = 'size-' + n;
    // The control only exists on the menu screen, so this is a no-op elsewhere.
    Array.prototype.forEach.call(document.querySelectorAll('.sizebtns button'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-size') === String(n)));
    });
    try { localStorage.setItem(SIZE_KEY, n); } catch (e) {}
  }
  app.addEventListener('click', function (e) {
    var b = e.target.closest('.sizebtns button');
    if (b) applySize(b.getAttribute('data-size'));
  });
  applySize(currentSize());

  function setOnline() {
    document.body.classList.toggle('offline', !navigator.onLine);
  }
  window.addEventListener('online', setOnline);
  window.addEventListener('offline', setOnline);
  setOnline();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function (e) {
        console.warn('service worker did not register:', e);
      });
    });
  }

  render('<p class="empty">Getting the machine list ready&hellip;</p>');
  UI2.ensureDefaultAftermarketBrands().catch(function (e) { console.warn('aftermarket brand seed failed:', e); });
  DB.count('models').then(function (n) {
    if (n) {
      // Already set up: open from what is on the phone straight away. Checking
      // for a newer machine list needs the network, and waiting on it before
      // showing anything made every launch hang on weak or no signal — exactly
      // where this app is meant to keep working. Do the check in the
      // background and only refresh if it actually changed something (and only
      // if he is still on the home screen, so a form is never wiped mid-typing).
      route();
      Seed.ensure().then(function (r) {
        if (r && !r.skipped && (!location.hash || location.hash === '#/')) route();
      }).catch(function (e) { console.warn('background seed check failed:', e); });
      return;
    }
    // First ever launch: there is nothing to show until the machine list loads.
    return Seed.ensure(function (msg) { render('<p class="empty">' + esc(msg) + '</p>'); })
      .then(route);
  }).catch(function (e) {
    console.error(e);
    fail(e);
  });

  window.route = route;
})();
