const esbuild = require('esbuild');
const path = require('path');
const fs = require('fs');

const watch = process.argv.includes('--watch');

// Create dist directory if it doesn't exist
if (!fs.existsSync('dist')) {
    fs.mkdirSync('dist', { recursive: true });
}

// Copy index.html to dist
const htmlContent = fs.readFileSync('index.html', 'utf-8');
fs.writeFileSync('dist/index.html', htmlContent);

// Copy CSS files
const copyFile = (src, dest) => {
    fs.copyFileSync(src, dest);
};

if (!fs.existsSync('dist/src')) {
    fs.mkdirSync('dist/src', { recursive: true });
}

copyFile('src/index.css', 'dist/src/index.css');
copyFile('src/App.css', 'dist/src/App.css');
// Copy service worker
if (fs.existsSync('sw.js')) {
    copyFile('sw.js', 'dist/sw.js');
}

const buildConfig = {
    entryPoints: ['src/main.jsx'],
    bundle: true,
    outfile: 'dist/bundle.js',
    loader: {
        '.js': 'jsx',
        '.jsx': 'jsx',
        '.css': 'css',
    },
    external: [],
    jsx: 'automatic',
    jsxImportSource: 'react',
    define: {
        'process.env.NODE_ENV': '"production"',
    },
    minify: !watch,
};

if (watch) {
    console.log('Building in watch mode (fallback watcher)...');
    // Initial build
    esbuild.build(buildConfig).then(() => {
        console.log('Initial build completed');
    }).catch(() => process.exit(1));

    // Simple file watcher to rebuild on changes (avoids esbuild watch option incompatibility)
    let rebuildTimer = null;
    const rebuild = () => {
        clearTimeout(rebuildTimer);
        rebuildTimer = setTimeout(() => {
            console.log('Change detected — rebuilding...');
            esbuild.build(buildConfig).then(() => console.log('Rebuild completed')).catch(err => console.error('Rebuild failed', err));
        }, 100);
    };

    // Watch src and index.html files
    const watchPaths = ['src', 'index.html', 'src/assets'];
    watchPaths.forEach((p) => {
        try {
            fs.watch(p, { recursive: true }, rebuild);
        } catch (err) {
            // ignore watch errors
        }
    });
} else {
    console.log('Building...');
    esbuild.build(buildConfig).then(() => {
        console.log('Build completed successfully');
    }).catch(() => process.exit(1));
}


