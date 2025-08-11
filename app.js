(() => {
  const $ = (s) => document.querySelector(s);
  const els = {
    dataInput: $("#dataInput"),
    sizeInput: $("#sizeInput"),
    sizeValue: $("#sizeValue"),
    eccSelect: $("#eccSelect"),
    dotsSelect: $("#dotsSelect"),
    cornersSquareSelect: $("#cornersSquareSelect"),
    cornersDotSelect: $("#cornersDotSelect"),
    fgColor: $("#fgColor"),
    bgColor: $("#bgColor"),
    marginInput: $("#marginInput"),
    logoFile: $("#logoFile"),
    logoSizeRange: $("#logoSizeRange"),
    logoSizeValue: $("#logoSizeValue"),
    logoMarginRange: $("#logoMarginRange"),
    logoMarginValue: $("#logoMarginValue"),
    hideBgDots: $("#hideBgDots"),
    autoGenerate: $("#autoGenerate"),
    generateBtn: $("#generateBtn"),
    downloadPngBtn: $("#downloadPngBtn"),
    downloadSvgBtn: $("#downloadSvgBtn"),
    resetBtn: $("#resetBtn"),
    qrContainer: $("#qrContainer"),
    loader: $("#loader"),
  };

  const defaults = {
    data: "https://brebeskab.go.id",
    size: 280,
    ecc: "Q",
    dots: "square",
    cornersSquare: "square",
    cornersDot: "square",
    fgColor: "#0f172a",
    bgColor: "#ffffff",
    margin: 10,
    logoSizePct: 23, // percent (10-40)
    logoMarginPx: 8, // px
    hideBgDots: true,
    autoGenerate: true
  };

  // Keep track of current logo URL (can be dataURL or blob: URL)
  let currentImageUrl = null;

  // QR Code instance using qr-code-styling
  const qrCode = new QRCodeStyling({
    width: defaults.size,
    height: defaults.size,
    type: "canvas",
    data: defaults.data,
    margin: defaults.margin,
    qrOptions: {
      errorCorrectionLevel: defaults.ecc
    },
    dotsOptions: {
      color: defaults.fgColor,
      type: defaults.dots
    },
    cornersSquareOptions: {
      color: defaults.fgColor,
      type: defaults.cornersSquare
    },
    cornersDotOptions: {
      color: defaults.fgColor,
      type: defaults.cornersDot
    },
    backgroundOptions: {
      color: defaults.bgColor
    },
    imageOptions: {
      crossOrigin: "anonymous",
      margin: defaults.logoMarginPx,
      hideBackgroundDots: defaults.hideBgDots,
      imageSize: defaults.logoSizePct / 100
    }
  });

  // Append to container
  qrCode.append(els.qrContainer);

  // Helpers
  function showLoader(show) {
    els.loader.hidden = !show;
  }

  function toNumber(el, fallback = 0) {
    const n = Number(el.value);
    return Number.isFinite(n) ? n : fallback;
  }

  function updateLabelRefs() {
    els.sizeValue.textContent = String(toNumber(els.sizeInput, defaults.size));
    els.logoSizeValue.textContent = String(toNumber(els.logoSizeRange, defaults.logoSizePct));
    els.logoMarginValue.textContent = String(toNumber(els.logoMarginRange, defaults.logoMarginPx));
  }

  function buildOptionsFromUI() {
    const size = toNumber(els.sizeInput, defaults.size);
    const data = (els.dataInput.value || "").trim() || defaults.data;

    const opts = {
      width: size,
      height: size,
      data,
      margin: toNumber(els.marginInput, defaults.margin),
      qrOptions: {
        errorCorrectionLevel: els.eccSelect.value || defaults.ecc
      },
      dotsOptions: {
        color: els.fgColor.value || defaults.fgColor,
        type: els.dotsSelect.value || defaults.dots
      },
      cornersSquareOptions: {
        color: els.fgColor.value || defaults.fgColor,
        type: els.cornersSquareSelect.value || defaults.cornersSquare
      },
      cornersDotOptions: {
        color: els.fgColor.value || defaults.fgColor,
        type: els.cornersDotSelect.value || defaults.cornersDot
      },
      backgroundOptions: {
        color: els.bgColor.value || defaults.bgColor
      },
      imageOptions: {
        crossOrigin: "anonymous",
        margin: toNumber(els.logoMarginRange, defaults.logoMarginPx),
        hideBackgroundDots: !!els.hideBgDots.checked,
        imageSize: (toNumber(els.logoSizeRange, defaults.logoSizePct) / 100)
      }
    };

    if (currentImageUrl) {
      opts.image = currentImageUrl;
    }
    return opts;
  }

  function updateQRCode() {
    showLoader(true);
    const opts = buildOptionsFromUI();
    try {
      qrCode.update(opts);
    } catch (e) {
      console.error("QR update error:", e);
    } finally {
      // small delay to allow re-render feel
      setTimeout(() => showLoader(false), 120);
    }
  }

  function maybeAutoUpdate() {
    if (els.autoGenerate.checked) updateQRCode();
  }

  function resetUI() {
    // Inputs
    els.dataInput.value = defaults.data;
    els.sizeInput.value = String(defaults.size);
    els.eccSelect.value = defaults.ecc;
    els.dotsSelect.value = defaults.dots;
    els.cornersSquareSelect.value = defaults.cornersSquare;
    els.cornersDotSelect.value = defaults.cornersDot;
    els.fgColor.value = defaults.fgColor;
    els.bgColor.value = defaults.bgColor;
    els.marginInput.value = String(defaults.margin);
    els.logoFile.value = "";
    els.logoSizeRange.value = String(defaults.logoSizePct);
    els.logoMarginRange.value = String(defaults.logoMarginPx);
    els.hideBgDots.checked = defaults.hideBgDots;
    els.autoGenerate.checked = defaults.autoGenerate;

    updateLabelRefs();
    // reset logo to default or fallback
    currentImageUrl && currentImageUrl.startsWith("blob:") && URL.revokeObjectURL(currentImageUrl);
    currentImageUrl = null;

    tryLoadDefaultLogo().finally(() => {
      updateQRCode();
    });
  }

  function setLogo(url) {
    // revoke previous blob url if any
    if (currentImageUrl && currentImageUrl.startsWith("blob:")) {
      try { URL.revokeObjectURL(currentImageUrl); } catch (_) {}
    }
    currentImageUrl = url;
    // Apply image immediately to show in preview
    try {
      qrCode.update({ image: url });
    } catch (e) {
      console.warn("Gagal mengatur logo:", e);
    }
  }

  async function tryLoadDefaultLogo() {
    const candidates = ["assets/brebes.png", "assets/brebes.png"];
    const isFile = location.protocol === "file:";
    // On file://, avoid fetch (blocked by CORS). Probe with Image instead.
    if (isFile) {
      for (const path of candidates) {
        const ok = await imageExists(path);
        if (ok) {
          setLogo(path);
          return true;
        }
      }
      const dataUrl = await generateFallbackLogo();
      setLogo(dataUrl);
      return false;
    }
    // HTTP/HTTPS: safe to use HEAD
    for (const path of candidates) {
      try {
        const res = await fetch(path, { method: "HEAD", cache: "no-store" });
        if (res.ok) {
          setLogo(path);
          return true;
        }
      } catch (e) {
        // continue
      }
    }
    const dataUrl = await generateFallbackLogo();
    setLogo(dataUrl);
    return false;
  }

  function generateFallbackLogo() {
    return new Promise((resolve) => {
      const size = 256;
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const ctx = c.getContext("2d");

      // transparent bg
      ctx.clearRect(0, 0, size, size);

      // gradient circle
      const r = size / 2;
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, "#22d3ee"); // primary
      grad.addColorStop(1, "#a78bfa"); // accent
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(r, r, r * 0.9, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fill();

      // letter B
      ctx.fillStyle = "#0b1020";
      ctx.font = `${Math.floor(size * 0.58)}px Poppins, Arial, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("B", r, r * 1.02);

      const dataUrl = c.toDataURL("image/png");
      resolve(dataUrl);
    });
  }

  // Helper to detect image existence without fetch (works on file://)
  function imageExists(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      // add cache buster
      img.src = src + (src.includes("?") ? "&" : "?") + "t=" + Date.now();
    });
  }

  // Event bindings
  // Live labels
  els.sizeInput.addEventListener("input", () => {
    updateLabelRefs();
    maybeAutoUpdate();
  });
  els.logoSizeRange.addEventListener("input", () => {
    updateLabelRefs();
    maybeAutoUpdate();
  });
  els.logoMarginRange.addEventListener("input", () => {
    updateLabelRefs();
    maybeAutoUpdate();
  });

  // Text input
  els.dataInput.addEventListener("input", () => {
    maybeAutoUpdate();
  });

  // Selects, colors, numeric
  [els.eccSelect, els.dotsSelect, els.cornersSquareSelect, els.cornersDotSelect, els.fgColor, els.bgColor, els.marginInput, els.hideBgDots].forEach((node) => {
    node.addEventListener("change", () => {
      maybeAutoUpdate();
    });
  });

  // Logo file upload
  els.logoFile.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.type !== "image/png") {
      alert("Mohon unggah gambar PNG.");
      return;
    }
    const url = URL.createObjectURL(file);
    setLogo(url);
    maybeAutoUpdate();
  });

  // Buttons
  els.generateBtn.addEventListener("click", () => {
    updateQRCode();
  });

  els.downloadPngBtn.addEventListener("click", () => {
    try {
      qrCode.download({ name: "qrcode-brebes", extension: "png" });
    } catch (e) {
      console.error("Gagal mengunduh PNG:", e);
    }
  });

  els.downloadSvgBtn.addEventListener("click", () => {
    try {
      qrCode.download({ name: "qrcode-brebes", extension: "svg" });
    } catch (e) {
      console.error("Gagal mengunduh SVG:", e);
    }
  });

  els.resetBtn.addEventListener("click", () => {
    resetUI();
  });

  // Initial setup
  updateLabelRefs();
  tryLoadDefaultLogo().finally(() => {
    updateQRCode();
  });
})();
