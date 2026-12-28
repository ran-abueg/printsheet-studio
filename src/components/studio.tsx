'use client';
import { useState, useRef, useEffect, useMemo } from 'react';
import {
  Camera,
  ArrowUpRight,
  ArrowRight,
  UploadSimple,
  ImageSquare,
  MagicWand,
  Check,
  CheckCircle,
  ShieldCheck,
  Printer,
  DownloadSimple,
  ArrowCounterClockwise,
  ArrowClockwise,
  SlidersHorizontal,
  TShirt,
  Eraser,
  Plus,
  Minus,
  Info,
  X,
  Question,
  Sun,
  Moon,
  ArrowsOut,
  FloppyDisk,
  Trash,
} from '@phosphor-icons/react';
import { packages, papers, sizes, peso, type PaperKey } from '@/lib/photo-studio/packages';
import { packLayout, mmToPixels, getCutMarks } from '@/lib/photo-studio/layout-packer';
import {
  validatePhoto,
  loadImage,
  removePhotoBackground,
  brushMask,
} from '@/lib/photo-studio/background-editor';
import {
  attireTemplates,
  defaultAttireTransform,
  applyAttireTransform,
  loadAttireImage,
  type AttireTemplate,
} from '@/lib/photo-studio/attire-templates';
import { readAttireLibrary, saveAttireTemplates, deleteAttireTemplate } from '@/lib/photo-studio/attire-library';
import { exportPdf, downloadBlob, cropPhoto } from '@/lib/photo-studio/pdf-export';
import TransformHandles from './transform-handles';
import { photoPoint } from '@/lib/photo-studio/transform-utils';

export default function Studio() {
  const [source, setSource] = useState('');
  const [filename, setFilename] = useState('');
  const [tab, setTab] = useState('background');
  const [color, setColor] = useState('#ffffff');
  const [hex, setHex] = useState('#ffffff');
  const [selected, setSelected] = useState('p1');
  const [paper, setPaper] = useState<PaperKey>('A4');
  const [marks, setMarks] = useState(true);
  const [tight, setTight] = useState(false);
  const [category, setCategory] = useState('packages');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [help, setHelp] = useState(false);
  const [dark, setDark] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [exposure, setExposure] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [photoRotation, setPhotoRotation] = useState(0);
  const [photoFlipX, setPhotoFlipX] = useState(false);
  const [photoFlipY, setPhotoFlipY] = useState(false);
  const [attireAspect, setAttireAspect] = useState(2 / 3);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [attire, setAttire] = useState('');
  const [customAttire, setCustomAttire] = useState<AttireTemplate[]>([]);
  const [attireSearch, setAttireSearch] = useState('');
  const [importingAttire, setImportingAttire] = useState(false);
  const attireInput = useRef<HTMLInputElement>(null);
  const allAttire = useMemo(() => [...attireTemplates, ...customAttire], [customAttire]);
  const [transform, setTransform] = useState(defaultAttireTransform);
  const [brush, setBrush] = useState<'erase' | 'restore' | null>(null);
  const [brushSize, setBrushSize] = useState(24);
  const [revision, setRevision] = useState(0);
  const [edited, setEdited] = useState('');
  const [renderVersion, setRenderVersion] = useState(0);
  const [pdf, setPdf] = useState<Blob | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [historyIndex, setHistoryIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const original = useRef<HTMLImageElement | null>(null);
  const mask = useRef<HTMLCanvasElement | null>(null);
  const history = useRef<ImageData[]>([]);
  const pointer = useRef<{ x: number; y: number; lastX: number; lastY: number } | null>(null);
  const generation = useRef(0);
  const pkg = packages.find((p) => p.id === selected)!;
  const layout = useMemo(() => {
    try {
      return { data: packLayout(pkg, paper, 3, tight ? 0 : 2), error: '' };
    } catch (e) {
      return { data: null, error: (e as Error).message };
    }
  }, [pkg, paper, tight]);
  useEffect(() => {
    readAttireLibrary()
      .then(setCustomAttire)
      .catch(() => {
        setError('Saved attire could not be loaded. You can still use the built-in suit.');
      });
  }, []);
  useEffect(() => {
    if (dark) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }, [dark]);
  const deleteAttire = () => {
    setAttire('');
    setTransform(defaultAttireTransform);
    setPdf(null);
  };
  async function removeSavedAttire(id: string) {
    try {
      await deleteAttireTemplate(id);
      setCustomAttire((items) => items.filter((item) => item.id !== id));
      setAttire((current) => current === id ? '' : current);
    } catch {
      setError('Could not delete saved attire. Please try again.');
    }
  }
  async function importAttire(files: FileList | null) {
    if (!files?.length) return;
    setImportingAttire(true);
    setError('');
    try {
      const added: AttireTemplate[] = [];
      for (const file of Array.from(files)) {
        if (file.type !== 'image/png' || file.size > 10 * 1024 * 1024)
          throw new Error('Use transparent PNG attire files smaller than 10 MB each.');
        const src = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error('Could not read attire file.'));
          reader.readAsDataURL(file);
        });
        const image = await loadImage(src);
        if (image.width * image.height > 16000000)
          throw new Error(`${file.name} is too large. Use an image under 16 megapixels.`);
        await loadAttireImage(src);
        added.push({
          id: `custom-${crypto.randomUUID()}`,
          name: file.name.replace(/\.png$/i, '').replace(/[-_]/g, ' '),
          category: 'My collection',
          src,
        });
      }
      await saveAttireTemplates(added);
      setCustomAttire((items) => [...items, ...added]);
      if (source) {
        setAttire(added[0].id);
        setTransform(defaultAttireTransform);
      }
      setAttireSearch('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setImportingAttire(false);
    }
  }
  const saveMask = () => {
    if (!mask.current) return;
    history.current = history.current.slice(0, historyIndex + 1);
    history.current.push(mask.current.getContext('2d')!.getImageData(0, 0, 900, 1100));
    if (history.current.length > 15) history.current.shift();
    setHistoryIndex(history.current.length - 1);
    setRevision((r) => r + 1);
  };
  const reset = () => {
    setBrightness(100);
    setContrast(100);
    setExposure(0);
    setZoom(1);
    setPhotoRotation(0);
    setPhotoFlipX(false);
    setPhotoFlipY(false);
    setPan({ x: 0, y: 0 });
    setAttire('');
    setTransform(defaultAttireTransform);
    setBrush(null);
    setColor('#ffffff');
    setHex('#ffffff');
    if (mask.current) {
      const ctx = mask.current.getContext('2d')!;
      ctx.clearRect(0, 0, 900, 1100);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 900, 1100);
      history.current = [ctx.getImageData(0, 0, 900, 1100)];
      setHistoryIndex(0);
    }
    setRevision((r) => r + 1);
  };
  async function upload(file?: File) {
    if (!file) return;
    setError('');
    setBusy('Opening your photo…');
    try {
      const img = await validatePhoto(file);
      const c = document.createElement('canvas');
      c.width = 900;
      c.height = 1100;
      const ctx = c.getContext('2d')!;
      const s = Math.max(900 / img.width, 1100 / img.height);
      ctx.drawImage(
        img,
        (900 - img.width * s) / 2,
        (1100 - img.height * s) / 2,
        img.width * s,
        img.height * s,
      );
      const url = c.toDataURL('image/png');
      original.current = await loadImage(url);
      mask.current = document.createElement('canvas');
      mask.current.width = 900;
      mask.current.height = 1100;
      setSource(url);
      setFilename(file.name);
      reset();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  }
  useEffect(() => {
    let cancelled = false;
    async function render() {
      if (!original.current || !mask.current || !canvas.current) return;
      setPdf(null);
      const layer = document.createElement('canvas');
      layer.width = 900;
      layer.height = 1100;
      const l = layer.getContext('2d')!;
      l.drawImage(original.current, 0, 0);
      l.globalCompositeOperation = 'destination-in';
      l.drawImage(mask.current, 0, 0);
      const ctx = canvas.current.getContext('2d')!;
      ctx.clearRect(0, 0, 900, 1100);
      if (color !== 'transparent') {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 900, 1100);
      }
      ctx.save();
      ctx.filter = `brightness(${brightness * Math.pow(2, exposure)}%) contrast(${contrast}%)`;
      ctx.translate(450 + pan.x * 900, 550 + pan.y * 1100);
      ctx.rotate((photoRotation * Math.PI) / 180);
      ctx.scale(zoom * (photoFlipX ? -1 : 1), zoom * (photoFlipY ? -1 : 1));
      ctx.drawImage(layer, -450, -550);
      ctx.restore();
      if (attire) {
        const template = allAttire.find((t) => t.id === attire);
        if (!template) return;
        const img = await loadAttireImage(template.src);
        if (cancelled) return;
        setAttireAspect(img.height / img.width);
        ctx.save();
        applyAttireTransform(ctx, transform, 900, 1100);
        ctx.drawImage(img, -450, -250, 900, (900 * img.height) / img.width);
        ctx.restore();
      }
      if (!cancelled) {
        setEdited(canvas.current.toDataURL('image/png'));
        setRenderVersion(value => value + 1);
      }
    }
    render().catch((e) => setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [
    source,
    color,
    brightness,
    contrast,
    exposure,
    zoom,
    pan,
    attire,
    transform,
    revision,
    allAttire,
    photoRotation,
    photoFlipX,
    photoFlipY,
  ]);
  useEffect(() => {
    setPdf(null);
    if (!edited || !layout.data) {
      setPdfBusy(false);
      return;
    }
    let cancelled = false;
    setPdfBusy(true);
    const timer = setTimeout(() => {
      exportPdf(edited, pkg, paper, marks, tight)
        .then((blob) => {
          if (!cancelled) setPdf(blob);
        })
        .catch((e) => {
          if (!cancelled) setError(e.message);
        })
        .finally(() => {
          if (!cancelled) setPdfBusy(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [edited, pkg, paper, marks, tight, layout, renderVersion]);
  useEffect(() => {
    if (!help) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setHelp(false);
        return;
      }
      if (event.key === 'Tab') {
        const items = document.querySelectorAll<HTMLElement>('.help-modal button, .help-modal a');
        const first = items[0],
          last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = oldOverflow;
      previous?.focus();
    };
  }, [help]);
  async function removeBg() {
    if (!source) return;
    setError('');
    setBusy('Preparing background tools…');
    const id = ++generation.current;
    try {
      const blob = await (await fetch(source)).blob();
      const result = await removePhotoBackground(blob, setBusy);
      const url = URL.createObjectURL(result);
      try {
        const img = await loadImage(url);
        if (id !== generation.current) return;
        const ctx = mask.current!.getContext('2d')!;
        ctx.clearRect(0, 0, 900, 1100);
        ctx.drawImage(img, 0, 0, 900, 1100);
        saveMask();
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      setError(`Background removal failed: ${(e as Error).message}`);
    } finally {
      setBusy('');
    }
  }
  function undo(direction: number) {
    const next = historyIndex + direction;
    if (next < 0 || next >= history.current.length) return;
    mask.current!.getContext('2d')!.putImageData(history.current[next], 0, 0);
    setHistoryIndex(next);
    setRevision((r) => r + 1);
  }
  function paint(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!pointer.current || !mask.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 900,
      y = ((e.clientY - rect.top) / rect.height) * 1100;
    if (brush) {
      const { x: mx, y: my } = photoPoint(x, y, pan, zoom, photoRotation, photoFlipX, photoFlipY);
      const prev = pointer.current;
      const dist = Math.hypot(mx - prev.lastX, my - prev.lastY);
      const steps = Math.max(1, Math.ceil(dist / (brushSize / 3)));
      for (let i = 1; i <= steps; i++)
        brushMask(
          mask.current,
          prev.lastX + ((mx - prev.lastX) * i) / steps,
          prev.lastY + ((my - prev.lastY) * i) / steps,
          brushSize / zoom,
          brush === 'restore',
        );
      pointer.current.lastX = mx;
      pointer.current.lastY = my;
      setRevision((r) => r + 1);
    } else {
      const dx = (e.clientX - pointer.current.x) / rect.width,
        dy = (e.clientY - pointer.current.y) / rect.height;
      if (tab === 'attire' && attire) setTransform((t) => ({ ...t, x: t.x + dx, y: t.y + dy }));
      else setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
      pointer.current.x = e.clientX;
      pointer.current.y = e.clientY;
    }
  }
  async function downloadImage(format: 'png' | 'jpeg') {
    if (!edited) return;
    const largest = pkg.items.reduce((a, b) =>
      sizes[a.size].width * sizes[a.size].height > sizes[b.size].width * sizes[b.size].height
        ? a
        : b,
    );
    const dim = sizes[largest.size];
    const url = await cropPhoto(edited, mmToPixels(dim.width), mmToPixels(dim.height));
    const img = await loadImage(url);
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d')!;
    if (format === 'jpeg') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(img, 0, 0);
    c.toBlob(
      (b) => {
        if (b) downloadBlob(b, `3rs-photo-${largest.size}.${format === 'jpeg' ? 'jpg' : 'png'}`);
      },
      `image/${format}`,
      1,
    );
  }
  const pieceCount = pkg.items.reduce((n, i) => n + i.count, 0);
  return (
    <>
      <header className="site-header">
        <a className="brand" href="/" aria-label="3RS Studio home">
          <span className="brand-mark">
            <Camera size={25} weight="bold" />
          </span>
          <span>
            <strong>
              3RS<span className="brand-light"> studio</span>
              <span className="brand-dot">.</span>
            </strong>
            <small>EMBOSS PRINTING SHOP</small>
          </span>
        </a>
        <nav>
          <a className="nav-active" href="#studio">
            Photo studio
          </a>
          <a href="#packages">Print packages</a>
          <button onClick={() => setHelp(true)}>
            How it works <ArrowUpRight size={14} />
          </button>
          <button
            aria-label={dark ? 'Light mode' : 'Dark mode'}
            title={dark ? 'Light mode' : 'Dark mode'}
            onClick={() => setDark((d) => !d)}
          >
            {dark ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </nav>
        <span className="local-badge">
          <ShieldCheck size={16} /> Your photos stay yours
        </span>
      </header>
      <main id="studio">
        <section className="intro">
          <div>
            <div className="eyebrow">
              <span /> BIG MOMENTS. PERFECT LITTLE PHOTOS.
            </div>
            <h1>
              Your photo. <span>Print-perfect.</span>
            </h1>
            <p>From a simple photo to a polished print. Let’s make you look your best.</p>
          </div>
          <div className="intro-note">
            <div className="note-icon">
              <Printer size={24} />
            </div>
            <div>
              <strong>Made for the real thing.</strong>
              <span>Exact sizes. Beautiful prints. Every time.</span>
            </div>
          </div>
        </section>
        <div className="steps">
          <a href="#editor" className="step active">
            <span className="step-number">01</span>
            <span>
              <strong>Upload & edit</strong>
              <small>A little polish goes a long way</small>
            </span>
            <ArrowRight size={18} />
          </a>
          <a href="#packages" className="step">
            <span className="step-number">02</span>
            <span>
              <strong>Pick your package</strong>
              <small>The right size for every occasion</small>
            </span>
            <ArrowRight size={18} />
          </a>
          <a href="#print" className="step">
            <span className="step-number">03</span>
            <span>
              <strong>Ready, set, print</strong>
              <small>Your perfect sheet, ready to go</small>
            </span>
            <CheckCircle size={21} />
          </a>
        </div>
        <div className="workspace">
          <section className="editor-panel panel" id="editor">
            <div className="panel-title">
              <h2>
                <span className="section-number">01</span> Your photo
              </h2>
              <button className="text-button" disabled={!source || !!busy} onClick={reset}>
                <ArrowCounterClockwise size={15} /> Reset edits
              </button>
            </div>
            <div className="editor-body">
              <div className="photo-area">
                <div className="photo-toolbar">
                  <span>
                    <ImageSquare size={15} /> {source ? 'Photo workspace' : 'A fresh start'}
                  </span>
                  <div>
                    {attire && (
                      <button
                        className="delete-attire"
                        title="Delete attire only"
                        onClick={deleteAttire}
                      >
                        <Trash size={15} /> Delete attire
                      </button>
                    )}
                    <button
                      title="Undo brush stroke"
                      aria-label="Undo brush stroke"
                      disabled={!source || historyIndex === 0}
                      onClick={() => undo(-1)}
                    >
                      <ArrowCounterClockwise size={17} />
                    </button>
                    <button
                      title="Redo brush stroke"
                      aria-label="Redo brush stroke"
                      disabled={historyIndex >= history.current.length - 1}
                      onClick={() => undo(1)}
                    >
                      <ArrowClockwise size={17} />
                    </button>
                  </div>
                </div>
                <div
                  className={`photo-stage ${dragging ? 'dragging' : ''} ${source ? 'has-photo' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    if (!busy) upload(e.dataTransfer.files[0]);
                  }}
                >
                  {!source ? (
                    <div className="upload-empty">
                      <div className="photo-stack">
                        <div className="back-photo" />
                        <div className="front-photo">
                          <ImageSquare size={56} weight="duotone" />
                          <span className="plus-badge">
                            <Plus size={19} weight="bold" />
                          </span>
                        </div>
                      </div>
                      <h3>A great print starts here.</h3>
                      <p>
                        Drag & drop your photo here,
                        <br />
                        or choose one from your device.
                      </p>
                      <button
                        className="primary upload-button"
                        disabled={!!busy}
                        onClick={() => input.current?.click()}
                      >
                        <UploadSimple size={18} /> Upload a photo
                      </button>
                      <small>
                        JPG, PNG or WEBP <span>·</span> Up to 20 MB
                      </small>
                      <button
                        className="sample-button"
                        onClick={async () => {
                          setBusy('Loading sample…');
                          try {
                            const r = await fetch('/sample-portrait.jpg');
                            if (!r.ok) throw new Error('Sample photo unavailable');
                            await upload(
                              new File([await r.blob()], 'sample-portrait.jpg', {
                                type: 'image/jpeg',
                              }),
                            );
                          } catch (e) {
                            setError((e as Error).message);
                          } finally {
                            setBusy('');
                          }
                        }}
                      >
                        Just looking? <u>Try a sample photo</u> <ArrowUpRight size={12} />
                      </button>
                    </div>
                  ) : (
                    <div className="canvas-wrap">
                      <canvas
                        width={900}
                        height={1100}
                        ref={canvas}
                        aria-label="Editable photo; drag to reposition"
                        onPointerDown={(e) => {
                          if (busy) return;
                          e.currentTarget.setPointerCapture(e.pointerId);
                          const rect = e.currentTarget.getBoundingClientRect();
                          const x = ((e.clientX - rect.left) / rect.width) * 900,
                            y = ((e.clientY - rect.top) / rect.height) * 1100;
                          const point = photoPoint(
                            x,
                            y,
                            pan,
                            zoom,
                            photoRotation,
                            photoFlipX,
                            photoFlipY,
                          );
                          pointer.current = {
                            x: e.clientX,
                            y: e.clientY,
                            lastX: point.x,
                            lastY: point.y,
                          };
                          paint(e);
                        }}
                        onPointerMove={paint}
                        onPointerUp={() => {
                          if (pointer.current && brush) saveMask();
                          pointer.current = null;
                        }}
                        onPointerCancel={() => {
                          if (pointer.current && brush) saveMask();
                          pointer.current = null;
                        }}
                        style={{ cursor: brush ? 'crosshair' : 'grab' }}
                      />
                      {!brush && !busy && (
                        <>
                          <TransformHandles
                            canvas={canvas}
                            layer={tab === 'attire' && attire ? 'attire' : 'photo'}
                            x={tab === 'attire' && attire ? transform.x : pan.x}
                            y={tab === 'attire' && attire ? transform.y : pan.y}
                            scale={tab === 'attire' && attire ? transform.scale : zoom}
                            rotation={
                              tab === 'attire' && attire ? transform.rotation : photoRotation
                            }
                            aspect={attireAspect}
                            flipY={tab === 'attire' && !!attire && !!transform.flipY}
                            onScale={(value) => {
                              if (tab === 'attire' && attire)
                                setTransform((t) => ({ ...t, scale: value }));
                              else setZoom(value);
                            }}
                            onRotate={(value) => {
                              if (tab === 'attire' && attire)
                                setTransform((t) => ({ ...t, rotation: value }));
                              else setPhotoRotation(value);
                            }}
                          />
                          <div
                            className="canvas-actions"
                            role="toolbar"
                            aria-label="Selected layer controls"
                          >
                            <button
                              aria-pressed={tab !== 'attire' || !attire}
                              onClick={() => setTab('adjust')}
                            >
                              Photo
                            </button>
                            {attire && (
                              <button
                                aria-pressed={tab === 'attire'}
                                onClick={() => setTab('attire')}
                              >
                                Attire
                              </button>
                            )}
                            <span />
                            <button
                              aria-label="Flip selection horizontally"
                              title="Flip horizontally"
                              onClick={() => {
                                if (tab === 'attire' && attire)
                                  setTransform((t) => ({ ...t, flip: !t.flip }));
                                else setPhotoFlipX((v) => !v);
                              }}
                            >
                              Flip ↔
                            </button>
                            <button
                              aria-label="Flip selection vertically"
                              title="Flip vertically"
                              onClick={() => {
                                if (tab === 'attire' && attire)
                                  setTransform((t) => ({ ...t, flipY: !t.flipY }));
                                else setPhotoFlipY((v) => !v);
                              }}
                            >
                              Flip ↕
                            </button>
                          </div>
                        </>
                      )}
                      <span className="canvas-hint">
                        {brush
                          ? `${brush === 'erase' ? 'Erase' : 'Restore'} brush · ${brushSize}px`
                          : tab === 'attire' && attire
                            ? 'Drag attire · Corners resize · Top handle rotates'
                            : 'Drag photo · Corners resize · Top handle rotates'}
                      </span>
                    </div>
                  )}
                  {busy && (
                    <div className="busy-overlay">
                      <span className="spinner" />
                      <strong>{busy}</strong>
                      <small>Hang tight. Good things take a moment.</small>
                    </div>
                  )}
                </div>
                <div className="photo-bottom">
                  <span>
                    <ShieldCheck size={14} />
                    {source ? filename : 'Private by design. Edited on your device.'}
                  </span>
                  {source && (
                    <button onClick={() => input.current?.click()} disabled={!!busy}>
                      Replace photo
                    </button>
                  )}
                  <span className="zoom-controls">
                    <button
                      aria-label="Zoom out"
                      disabled={!source}
                      onClick={() => setZoom((z) => Math.max(0.25, z - 0.1))}
                    >
                      <Minus size={13} />
                    </button>
                    {Math.round(zoom * 100)}%
                    <button
                      aria-label="Zoom in"
                      disabled={!source}
                      onClick={() => setZoom((z) => Math.min(3, z + 0.1))}
                    >
                      <Plus size={13} />
                    </button>
                  </span>
                </div>
                <input
                  ref={input}
                  hidden
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    upload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>
              <aside className="edit-controls">
                <div className="edit-tabs" role="tablist" aria-label="Photo editing tools">
                  {[
                    { id: 'background', icon: Eraser, label: 'Background' },
                    { id: 'attire', icon: TShirt, label: 'Attire' },
                    { id: 'adjust', icon: SlidersHorizontal, label: 'Adjust' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      role="tab"
                      aria-selected={tab === t.id}
                      className={tab === t.id ? 'selected' : ''}
                      onClick={() => {
                        setTab(t.id);
                        setBrush(null);
                      }}
                    >
                      <t.icon size={20} />
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
                {tab === 'background' ? (
                  <>
                    <div className="control-section">
                      <h3>Clean up your background</h3>
                      <p>Keep the focus on you.</p>
                      <button
                        className="remove-button"
                        disabled={!source || !!busy}
                        onClick={removeBg}
                      >
                        <MagicWand size={18} /> Remove background <span>AUTO</span>
                      </button>
                      <small className="model-note">One click. A fresh, clean canvas.</small>
                    </div>
                    <div className="control-section">
                      <div className="label-row">
                        <h3>Background color</h3>
                        <span className="tiny-label">
                          {color === 'transparent' ? 'None' : color.toUpperCase()}
                        </span>
                      </div>
                      <div className="color-swatches">
                        {[
                          ['White', '#ffffff'],
                          ['Light blue', '#c5e4f5'],
                          ['Royal blue', '#2455c6'],
                          ['Red', '#e44141'],
                          ['Gray', '#d2d4d6'],
                          ['Transparent', 'transparent'],
                        ].map(([label, c]) => (
                          <button
                            key={c}
                            title={label}
                            aria-label={`${label} background`}
                            aria-pressed={color === c}
                            className={`${color === c ? 'chosen' : ''} ${c === 'transparent' ? 'checker' : ''}`}
                            style={{ backgroundColor: c }}
                            onClick={() => {
                              setColor(c);
                              if (c !== 'transparent') setHex(c);
                            }}
                          >
                            {color === c && (
                              <Check
                                size={15}
                                color={['#2455c6', '#e44141'].includes(c) ? 'white' : '#253f35'}
                                weight="bold"
                              />
                            )}
                          </button>
                        ))}
                      </div>
                      <div className="custom-color">
                        <input
                          aria-label="Custom background color"
                          type="color"
                          value={hex}
                          onChange={(e) => {
                            setHex(e.target.value);
                            setColor(e.target.value);
                          }}
                        />
                        <span>Custom color</span>
                        <input
                          aria-label="Background color hex"
                          value={hex}
                          onChange={(e) => {
                            setHex(e.target.value);
                            if (/^#[0-9a-f]{6}$/i.test(e.target.value)) setColor(e.target.value);
                          }}
                          onBlur={() => {
                            if (!/^#[0-9a-f]{6}$/i.test(hex))
                              setHex(color === 'transparent' ? '#ffffff' : color);
                          }}
                        />
                      </div>
                    </div>
                    <div className="control-section touchup">
                      <div className="label-row">
                        <h3>Fine-tune the edges</h3>
                        <span className="optional">OPTIONAL</span>
                      </div>
                      <p>A little touch-up for hair & shoulders.</p>
                      <div className="segmented">
                        <button
                          className={brush === 'erase' ? 'selected' : ''}
                          disabled={!source}
                          onClick={() => setBrush(brush === 'erase' ? null : 'erase')}
                        >
                          <Eraser size={15} /> Erase
                        </button>
                        <button
                          className={brush === 'restore' ? 'selected' : ''}
                          disabled={!source}
                          onClick={() => setBrush(brush === 'restore' ? null : 'restore')}
                        >
                          <ArrowCounterClockwise size={15} /> Restore
                        </button>
                      </div>
                      <label className="range-label">
                        Brush size <span>{brushSize} px</span>
                        <input
                          type="range"
                          min={4}
                          max={80}
                          value={brushSize}
                          onChange={(e) => setBrushSize(+e.target.value)}
                        />
                      </label>
                    </div>
                    <div className="tip">
                      <Sun size={19} />
                      <p>
                        <strong>A little photo tip</strong>Face the light, look straight ahead, and
                        keep your shoulders visible.
                      </p>
                    </div>
                  </>
                ) : tab === 'attire' ? (
                  <>
                    <div className="control-section">
                      <h3>Dress for the occasion</h3>
                      <p>
                        {attireTemplates.length} attire styles. Align the collar below your
                        chin.
                      </p>
                      <button
                        className="secondary"
                        disabled={importingAttire}
                        onClick={() => attireInput.current?.click()}
                      >
                        <UploadSimple size={15} />{' '}
                        {importingAttire ? 'Importing attire…' : 'Add attire PNGs'}
                      </button>
                      <input
                        ref={attireInput}
                        hidden
                        type="file"
                        accept="image/png"
                        multiple
                        onChange={(e) => {
                          importAttire(e.target.files);
                          e.target.value = '';
                        }}
                      />
                      <p>Import a whole collection. Your PNGs stay saved in this browser.</p>
                      {allAttire.length > 4 && (
                        <input
                          className="attire-search"
                          aria-label="Search attire"
                          placeholder="Search your attire…"
                          value={attireSearch}
                          onChange={(e) => setAttireSearch(e.target.value)}
                        />
                      )}
                      <div className="attire-grid">
                        <button className={!attire ? 'selected' : ''} onClick={deleteAttire}>
                          Original photo
                        </button>
                        {allAttire
                          .filter((t) => t.name.toLowerCase().includes(attireSearch.toLowerCase()))
                          .map((t) => (
                            <div className="attire-card" key={t.id}>
                            <button
                              disabled={!source}
                              className={attire === t.id ? 'selected' : ''}
                              key={t.id}
                              onClick={() => {
                                setAttire(t.id);
                                setTransform(defaultAttireTransform);
                              }}
                            >
                              <AttireThumbnail src={t.src} />
                              <small>{t.category}</small>
                              {t.name}
                            </button>
                            {customAttire.some((item) => item.id === t.id) && (
                              <button
                                type="button"
                                className="attire-card-delete"
                                aria-label={`Delete ${t.name} from collection`}
                                title="Delete from collection"
                                onClick={() => removeSavedAttire(t.id)}
                              >
                                <Trash size={16} aria-hidden="true" />
                              </button>
                            )}
                            </div>
                          ))}
                      </div>
                    </div>
                    {attire && (
                      <div className="control-section">
                        <button className="secondary delete-attire" onClick={deleteAttire}>
                          <Trash size={15} /> Remove selected attire
                        </button>
                        <Range
                          label="Scale"
                          value={transform.scale}
                          min={0.25}
                          max={3}
                          step={0.01}
                          onChange={(v) => setTransform((t) => ({ ...t, scale: v }))}
                        />
                        <Range
                          label="Rotation"
                          value={transform.rotation}
                          min={-180}
                          max={180}
                          onChange={(v) => setTransform((t) => ({ ...t, rotation: v }))}
                        />
                        <Range
                          label="Horizontal position"
                          value={transform.x}
                          min={-0.5}
                          max={0.5}
                          step={0.01}
                          onChange={(v) => setTransform((t) => ({ ...t, x: v }))}
                        />
                        <Range
                          label="Vertical position"
                          value={transform.y}
                          min={-0.5}
                          max={0.5}
                          step={0.01}
                          onChange={(v) => setTransform((t) => ({ ...t, y: v }))}
                        />
                        <button
                          className="secondary"
                          onClick={() => setTransform((t) => ({ ...t, flip: !t.flip }))}
                        >
                          Flip horizontally
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="control-section">
                      <h3>A little extra polish</h3>
                      <p>Small adjustments. A natural finish.</p>
                      <button
                        className="remove-button"
                        disabled={!source}
                        onClick={() => {
                          setBrightness(104);
                          setContrast(106);
                          setExposure(0.05);
                        }}
                      >
                        <MagicWand size={18} /> Auto-enhance
                      </button>
                    </div>
                    <div className="control-section">
                      <Range
                        label="Brightness"
                        value={brightness}
                        min={50}
                        max={150}
                        onChange={setBrightness}
                      />
                      <Range
                        label="Contrast"
                        value={contrast}
                        min={50}
                        max={150}
                        onChange={setContrast}
                      />
                      <Range
                        label="Exposure"
                        value={exposure}
                        min={-1}
                        max={1}
                        step={0.05}
                        onChange={setExposure}
                      />
                      <Range
                        label="Zoom"
                        value={zoom}
                        min={0.25}
                        max={3}
                        step={0.05}
                        onChange={setZoom}
                      />
                      <Range
                        label="Photo rotation"
                        value={photoRotation}
                        min={-180}
                        max={180}
                        onChange={setPhotoRotation}
                      />
                      <Range
                        label="Horizontal position"
                        value={pan.x}
                        min={-0.5}
                        max={0.5}
                        step={0.01}
                        onChange={(v) => setPan((p) => ({ ...p, x: v }))}
                      />
                      <Range
                        label="Vertical position"
                        value={pan.y}
                        min={-0.5}
                        max={0.5}
                        step={0.01}
                        onChange={(v) => setPan((p) => ({ ...p, y: v }))}
                      />
                    </div>
                  </>
                )}
              </aside>
            </div>
          </section>
          <section className="print-panel panel" id="print">
            <div className="panel-title">
              <h2>
                <span className="section-number">03</span> Print preview
              </h2>
              <span className="live-tag">
                <span /> LIVE
              </span>
            </div>
            <div className="print-content">
              <div className="paper-settings">
                <label>
                  Paper size{' '}
                  <select
                    aria-label="Paper size"
                    value={paper}
                    onChange={(e) => {
                      setPaper(e.target.value as PaperKey);
                      setPageIndex(0);
                    }}
                  >
                    {Object.keys(papers).map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <span>
                  {papers[paper].width} × {papers[paper].height} mm
                </span>
              </div>
              <div className="sheet-stage">
                <div
                  className="sheet"
                  style={{ aspectRatio: `${papers[paper].width}/${papers[paper].height}` }}
                >
                  {layout.data?.pages[Math.min(pageIndex, layout.data.pages.length - 1)].map(
                    (p, i) => (
                      <div
                        className={`sheet-photo ${tight ? 'tight-photo' : ''} ${edited ? 'filled' : ''}`}
                        key={i}
                        style={{
                          left: `${(p.x / papers[paper].width) * 100}%`,
                          top: `${(p.y / papers[paper].height) * 100}%`,
                          width: `${(p.width / papers[paper].width) * 100}%`,
                          height: `${(p.height / papers[paper].height) * 100}%`,
                        }}
                      >
                        {edited ? (
                          <img
                            src={edited}
                            alt={`${sizes[p.size].label} print`}
                            style={
                              p.rotated
                                ? {
                                    width: `${(p.height / p.width) * 100}%`,
                                    height: `${(p.width / p.height) * 100}%`,
                                    position: 'absolute',
                                    top: '50%',
                                    left: '50%',
                                    transform: 'translate(-50%, -50%) rotate(-90deg)',
                                  }
                                : {}
                            }
                          />
                        ) : (
                          <>
                            <ImageSquare size={p.width < 30 ? 12 : 20} />
                            <span>{sizes[p.size].label}</span>
                          </>
                        )}
                      </div>
                    ),
                  )}
                  {marks && layout.data && (
                    <svg
                      className="sheet-cut-marks"
                      viewBox={`0 0 ${papers[paper].width} ${papers[paper].height}`}
                      aria-hidden="true"
                    >
                      {getCutMarks(
                        layout.data.pages[Math.min(pageIndex, layout.data.pages.length - 1)],
                      ).map((m, i) => (
                        <line
                          key={i}
                          x1={m.x1}
                          y1={m.y1}
                          x2={m.x2}
                          y2={m.y2}
                          stroke="#92998a"
                          strokeWidth={0.0882}
                        />
                      ))}
                    </svg>
                  )}
                  {!source && (
                    <div className="sheet-placeholder">
                      <ImageSquare size={23} />
                      <span>Your photo belongs here</span>
                      <small>Upload to bring your sheet to life</small>
                    </div>
                  )}
                </div>
              </div>
              <div className="sheet-caption">
                <span>
                  {paper} · {layout.data?.pages.length || 0}{' '}
                  {layout.data?.pages.length === 1 ? 'sheet' : 'sheets'}
                </span>
                <span>
                  300 DPI <CheckCircle size={13} />
                </span>
              </div>
              {(layout.data?.pages.length || 0) > 1 && (
                <div className="page-nav">
                  {layout.data?.pages.map((_, i) => (
                    <button
                      key={i}
                      className={pageIndex === i ? 'selected' : ''}
                      onClick={() => setPageIndex(i)}
                    >
                      Page {i + 1}
                    </button>
                  ))}
                </div>
              )}
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={tight}
                  onChange={(e) => {
                    setTight(e.target.checked);
                    setPageIndex(0);
                  }}
                />
                <span>Tight layout</span>
                <span className="muted">No gaps · shared cuts</span>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={marks}
                  onChange={(e) => setMarks(e.target.checked)}
                />
                <span>Show cut lines</span>
                <span className="muted">For an easier trim</span>
              </label>
              <div className="order-summary">
                <div>
                  <strong>{pkg.name}</strong>
                  <span>
                    {pieceCount} {pieceCount === 1 ? 'photo' : 'photos'} ·{' '}
                    {pkg.items.map((i) => `${i.count} ${sizes[i.size].label}`).join(' + ')}
                  </span>
                </div>
                <strong>{peso(pkg.price)}</strong>
              </div>
              {layout.error && (
                <p className="inline-error" role="alert">
                  {layout.error}
                </p>
              )}
              <button
                className="primary download-button"
                disabled={!pdf || pdfBusy || !!busy}
                onClick={() => pdf && downloadBlob(pdf, `3rs-${pkg.id}-${paper}.pdf`)}
              >
                <DownloadSimple size={18} />
                {pdfBusy ? 'Preparing your PDF…' : 'Download print-ready PDF'}
                <ArrowRight size={17} />
              </button>
              <div className="image-downloads">
                <button disabled={!edited} onClick={() => downloadImage('png')}>
                  Download PNG
                </button>
                <span>·</span>
                <button disabled={!edited} onClick={() => downloadImage('jpeg')}>
                  Download JPG
                </button>
                {pdf && (
                  <>
                    <span>·</span>
                    <button
                      onClick={() => {
                        const url = URL.createObjectURL(pdf);
                        window.open(url, '_blank', 'noopener,noreferrer');
                        setTimeout(() => URL.revokeObjectURL(url), 60000);
                      }}
                    >
                      View PDF
                    </button>
                  </>
                )}
              </div>
              <div className="print-note">
                <Info size={15} />
                <span>
                  Print at <strong>100% / Actual Size.</strong> Skip “Fit to page” for perfectly
                  sized photos.
                </span>
              </div>
            </div>
          </section>
          <section className="packages-panel panel" id="packages">
            <div className="panel-title">
              <h2>
                <span className="section-number">02</span> A package for every need
              </h2>
              <span className="prices-note">Small prices. Big possibilities.</span>
            </div>
            <div className="packages-content">
              <div className="package-tabs">
                <div>
                  <button
                    className={category === 'packages' ? 'selected' : ''}
                    onClick={() => setCategory('packages')}
                  >
                    ID packages <span>5</span>
                  </button>
                  <button
                    className={category === 'single' ? 'selected' : ''}
                    onClick={() => setCategory('single')}
                  >
                    Single prints <span>5</span>
                  </button>
                </div>
                <small>All prices in Philippine Peso (PHP)</small>
              </div>
              <div className="package-grid">
                {packages
                  .filter((p) =>
                    category === 'packages' ? p.items.length > 1 : p.items.length === 1,
                  )
                  .map((p) => (
                    <button
                      key={p.id}
                      className={`package-card ${selected === p.id ? 'selected' : ''}`}
                      onClick={() => {
                        setSelected(p.id);
                        setPageIndex(0);
                      }}
                      aria-pressed={selected === p.id}
                    >
                      <div className="package-card-top">
                        <span className="radio-dot">{selected === p.id && <span />}</span>
                        {p.tag && <span className="popular">{p.tag}</span>}
                        <strong>{peso(p.price)}</strong>
                      </div>
                      <div className="mini-layout">
                        {p.items.map((item, i) => (
                          <div key={i} className="mini-group">
                            {Array.from({ length: Math.min(item.count, 8) }, (_, j) => (
                              <span
                                key={j}
                                style={{
                                  width:
                                    item.size === '1x1' ? 13 : item.size === 'passport' ? 16 : 22,
                                  height:
                                    item.size === '1x1' ? 13 : item.size === 'passport' ? 22 : 22,
                                }}
                              >
                                {edited ? <img src={edited} alt="" /> : <ImageSquare size={10} />}
                              </span>
                            ))}
                          </div>
                        ))}
                      </div>
                      <h3>{p.name}</h3>
                      <div className="piece-list">
                        {p.items.map((i) => (
                          <span key={i.size}>
                            {sizes[i.size].label}
                            <strong>
                              {i.count} {i.count === 1 ? 'pc' : 'pcs'}
                            </strong>
                          </span>
                        ))}
                      </div>
                    </button>
                  ))}
              </div>
              <div className="package-foot">
                <CheckCircle size={15} />
                <span>Precisely sized. Automatically arranged. Ready when you are.</span>
                <span>Passport: 35 × 45 mm</span>
              </div>
            </div>
          </section>
        </div>
        <footer>
          <span>Made with care, printed with 3RS.</span>
          <span>
            <ShieldCheck size={14} /> Local editing <i /> <ArrowsOut size={14} /> True-to-size
            prints <i /> <FloppyDisk size={14} /> No sign-up needed
          </span>
          <button onClick={() => setHelp(true)}>
            A little help? <Question size={16} />
          </button>
        </footer>
      </main>
      {error && (
        <div className="error-toast" role="alert">
          <Info size={20} />
          <span>{error}</span>
          <button aria-label="Dismiss error" onClick={() => setError('')}>
            <X size={18} />
          </button>
        </div>
      )}
      {help && (
        <div className="modal-backdrop" onClick={() => setHelp(false)}>
          <div
            className="help-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              aria-label="Close help"
              onClick={() => setHelp(false)}
              autoFocus
            >
              <X size={22} />
            </button>
            <span className="brand-mark">
              <Camera size={25} />
            </span>
            <h2 id="help-title">A great photo. Three easy steps.</h2>
            <ol>
              <li>
                <strong>Upload & make it yours.</strong>
                <p>
                  Use a clear, front-facing photo. Remove the background, choose a color, or add
                  formal attire. Drag the photo to adjust its position. Square prints use a centered
                  crop.
                </p>
              </li>
              <li>
                <strong>Pick your perfect package.</strong>
                <p>
                  Choose an ID bundle or a single print. The preview updates automatically. Use A4
                  for larger bundles; small papers may need several sheets.
                </p>
              </li>
              <li>
                <strong>Download & print.</strong>
                <p>
                  Open the PDF and select Actual Size / 100% in your print settings. Use the
                  selected paper size. The shop prices shown are for printing; this app does not
                  collect payment.
                </p>
              </li>
            </ol>
            <p className="help-note">
              Background removal downloads a model on first use. Photos stay on your device unless a
              shop administrator enables an external editing service. Low-resolution images cannot
              gain real detail from a 300 DPI export.
            </p>
            <button className="primary" onClick={() => setHelp(false)}>
              Let’s make a great print <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
function AttireThumbnail({ src }: { src: string }) {
  const [preview, setPreview] = useState('');
  useEffect(() => {
    let cancelled = false;
    loadAttireImage(src)
      .then((image) => {
        const canvas = document.createElement('canvas');
        canvas.width = 200;
        canvas.height = Math.round((200 * image.height) / image.width);
        canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
        if (!cancelled) setPreview(canvas.toDataURL('image/png'));
      })
      .catch(() => {
        if (!cancelled) setPreview('');
      });
    return () => {
      cancelled = true;
    };
  }, [src]);
  return preview ? <img src={preview} alt="" /> : <span>Loading preview…</span>;
}
function Range({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="range-label">
      {label}
      <span>{Number(value.toFixed(2))}</span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
      />
    </label>
  );
}
