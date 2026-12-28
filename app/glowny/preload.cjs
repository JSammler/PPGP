const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('gra', { wywolaj: (metoda, dane) => ipcRenderer.invoke('gra', metoda, dane), pdf: (nazwa) => ipcRenderer.invoke('pdf', nazwa) });
