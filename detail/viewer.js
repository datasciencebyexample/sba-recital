const pdfjs = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/';
const filename = new URLSearchParams(location.search).get('file') ?? '';
const path = filename.split('/');
const status = document.getElementById('pdf-status');

if (!/\.pdf$/i.test(filename) || /[\\\u0000-\u001f]/.test(filename) ||
    path.some((part) => !part || part === '.' || part === '..')) {
    status.textContent = 'Choose a PDF from the recital details list.';
} else {
    const pdfUrl = new URL(path.map(encodeURIComponent).join('/'), location.href);
    const original = document.getElementById('original-pdf');
    original.href = pdfUrl.href;
    original.hidden = false;

    const title = path.at(-1).replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
    document.getElementById('pdf-title').textContent = title;
    document.title = `${title} | Recital Details`;

    loadViewer(pdfUrl).catch((error) => {
        console.error('PDF viewer failed to load', error);
        status.textContent = 'Could not load the viewer. Use “Open original PDF” to open the file.';
    });
}

async function loadViewer(url) {
    const { getDocument, GlobalWorkerOptions } = await import(`${pdfjs}legacy/build/pdf.min.mjs`);
    const { EventBus, FindState, PDFFindController, PDFLinkService, PDFViewer } =
        await import(`${pdfjs}legacy/web/pdf_viewer.mjs`);
    GlobalWorkerOptions.workerSrc = `${pdfjs}legacy/build/pdf.worker.min.mjs`;

    const eventBus = new EventBus();
    const linkService = new PDFLinkService({ eventBus });
    const findController = new PDFFindController({ eventBus, linkService });
    const viewer = new PDFViewer({
        container: document.getElementById('pdf-scroll'),
        eventBus,
        linkService,
        findController,
        imageResourcesPath: `${pdfjs}legacy/web/images/`,
    });
    linkService.setViewer(viewer);

    const form = document.getElementById('pdf-search');
    const input = document.getElementById('pdf-query');
    const previous = document.getElementById('previous-match');
    const next = document.getElementById('next-match');

    function find(type, findPrevious = false) {
        eventBus.dispatch('find', {
            source: form,
            type,
            query: input.value.trim(),
            caseSensitive: false,
            entireWord: false,
            highlightAll: true,
            matchDiacritics: false,
            findPrevious,
        });
    }

    function showCount({ current, total }) {
        if (!input.value.trim() || !current) return;
        status.textContent = `Match ${current} of ${total}`;
        previous.disabled = next.disabled = false;
    }

    eventBus.on('updatefindmatchescount', ({ matchesCount }) => showCount(matchesCount));
    eventBus.on('updatefindcontrolstate', ({ state, matchesCount, rawQuery }) => {
        if (!rawQuery || rawQuery !== input.value.trim()) return;
        if (state === FindState.NOT_FOUND) {
            status.textContent = 'No matches found.';
            previous.disabled = next.disabled = true;
        } else if (state !== FindState.PENDING) {
            showCount(matchesCount);
        }
    });

    function search() {
        previous.disabled = next.disabled = true;
        status.textContent = input.value.trim() ? 'Searching…' : '';
        find('');
    }

    input.addEventListener('input', (event) => {
        if (!event.isComposing) search();
    });
    input.addEventListener('compositionend', search);
    previous.addEventListener('click', () => find('again', true));
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (!next.disabled) find('again');
    });
    document.addEventListener('keydown', (event) => {
        if (!input.disabled && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
            event.preventDefault();
            input.focus();
            input.select();
        }
    });

    eventBus.on('pagesinit', () => {
        viewer.currentScaleValue = 'page-width';
        input.disabled = false;
        status.textContent = '';
    });
    const pdfDocument = await getDocument({
        url: url.href,
        cMapUrl: `${pdfjs}cmaps/`,
        standardFontDataUrl: `${pdfjs}standard_fonts/`,
        wasmUrl: `${pdfjs}wasm/`,
        iccUrl: `${pdfjs}iccs/`,
    }).promise;
    linkService.setDocument(pdfDocument);
    viewer.setDocument(pdfDocument);
    await viewer.pagesPromise;
}
