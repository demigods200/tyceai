import { openDB } from 'idb';

const DB_NAME = 'TyceFilesDB';
const STORE_NAME = 'files';
const DB_VERSION = 1;

export function useIndexedDB() {
  const initDB = async () => {
    return openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
        }
      },
    });
  };

  const saveFiles = async (files) => {
    try {
      const db = await initDB();
      
      // Clear existing files first
      await clearFiles();

      // Convert files to array buffers first
      const fileBuffers = await Promise.all(
        files.map(file => 
          new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve({
              name: file.name,
              type: file.type,
              size: file.size,
              data: reader.result,
              timestamp: new Date().getTime(),
            });
            reader.onerror = () => reject(reader.error);
            reader.readAsArrayBuffer(file);
          })
        )
      );

      // Now save all files in a single transaction
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      
      await Promise.all([
        ...fileBuffers.map(fileData => store.add(fileData)),
        tx.done
      ]);

    } catch (error) {
      console.error('Error saving files:', error);
      throw error;
    }
  };

  const getFiles = async () => {
    try {
      const db = await initDB();
      const filesData = await db.getAll(STORE_NAME);
      
      return filesData.map(fileData => 
        new File([fileData.data], fileData.name, { type: fileData.type })
      );
    } catch (error) {
      console.error('Error getting files:', error);
      throw error;
    }
  };

  const clearFiles = async () => {
    try {
      const db = await initDB();
      await db.clear(STORE_NAME);
      console.log('Files cleared successfully');
    } catch (error) {
      console.error('Error clearing files:', error);
      throw error;
    }
  };

  return { saveFiles, getFiles, clearFiles };
}