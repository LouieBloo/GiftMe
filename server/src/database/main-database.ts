import mongoose from 'mongoose';
import mainConfig from '../../config/main-app-config.js';
import { logError } from '../lib/logger.js';

let listening = false;

export async function connect() {
  await mongoose.connect(mainConfig.database.url as string);
  // errors after the initial connect (dropped connection etc.); the logger skips the DB write while disconnected
  if (!listening) {
    listening = true;
    mongoose.connection.on('error', (err) => logError('database', err));
  }
  console.log('Mongoose connected successfully <3');
}

export async function disconnect() {
  await mongoose.disconnect();
}
