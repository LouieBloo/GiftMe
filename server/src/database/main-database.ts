import mongoose from 'mongoose';
import mainConfig from '../../config/main-app-config.js';

export async function connect() {
  await mongoose.connect(mainConfig.database.url as string);
  console.log('Mongoose connected successfully <3');
}

export async function disconnect() {
  await mongoose.disconnect();
}
