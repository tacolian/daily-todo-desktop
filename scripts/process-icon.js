const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const sourcePath = path.join(root, 'assets', 'app-icon-source.png');
const outputPath = path.join(root, 'assets', 'app-icon.png');

app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false, webPreferences: { contextIsolation: true } });
  await window.loadURL('about:blank');
  const source = `data:image/png;base64,${fs.readFileSync(sourcePath).toString('base64')}`;
  const result = await window.webContents.executeJavaScript(`(async () => {
    const image = new Image();
    image.src = ${JSON.stringify(source)};
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, 1024, 1024);
    const pixels = context.getImageData(0, 0, 1024, 1024);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const greenDominance = g - Math.max(r, b);
      if (g > 145 && greenDominance > 65) {
        const alpha = Math.max(0, Math.min(255, 255 - (greenDominance - 65) * 4));
        data[i + 3] = alpha;
        if (alpha > 0) {
          data[i] = Math.min(255, r * 255 / alpha);
          data[i + 1] = Math.min(255, Math.max(0, g - greenDominance) * 255 / alpha);
          data[i + 2] = Math.min(255, b * 255 / alpha);
        }
      }
    }
    context.putImageData(pixels, 0, 0);
    return canvas.toDataURL('image/png');
  })()`);
  fs.writeFileSync(outputPath, Buffer.from(result.split(',')[1], 'base64'));
  window.destroy();
  app.quit();
}).catch((error) => {
  console.error(error);
  app.exit(1);
});
