import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import mainConfig from '../../config/main-app-config.js';
import { hashPassword, verifyPassword, generateResetToken, hashResetToken } from '../lib/passwords.js';
import * as emailService from '../emails/email-service.js';

const { Schema } = mongoose;

export interface IUser {
  name: string;
  email: string;
  registration?: { emailToken?: string | null; validEmail: boolean };
  dateCreated: Date;
  pwHash?: string;
  pwSalt?: string;
  /** undefined = legacy PBKDF2 (1000 iterations); upgraded to scrypt on the next successful login */
  pwAlgo?: string;
  lastOnline: Date;
  /** Grants access to the admin pages and API. Set by hand in Mongo or by another admin. */
  isAdmin?: boolean;
  /** A disabled user can't log in. */
  disabled?: boolean;
  passwordReset?: { token?: string | null; expirationDate?: Date | null } | null;
}

export interface IUserMethods {
  setPassword(password: string): Promise<void>;
  validPassword(password: string): Promise<boolean>;
  passwordNeedsUpgrade(): boolean;
  generateJwt(): string;
  resetPassword(): string;
  checkToken(token: unknown): boolean;
  clearPasswordReset(): void;
  sendResetPasswordEmail(token: string): Promise<void>;
}

type UserModel = mongoose.Model<IUser, object, IUserMethods>;

const usersSchema = new Schema<IUser, UserModel, IUserMethods>({
  name: { type: String, required: true },
  email: { type: String, unique: true, required: true },
  registration: {
    emailToken: { type: String },
    validEmail: { type: Boolean, default: false }
  },
  dateCreated: { type: Date, default: Date.now },
  pwHash: String,
  pwSalt: String,
  // undefined = legacy PBKDF2 (1000 iterations); upgraded to scrypt on the next successful login
  pwAlgo: String,
  lastOnline: { type: Date, default: Date.now, required: true },
  isAdmin: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  passwordReset: {
    // sha256 of the emailed token, never the token itself
    token: { type: String },
    expirationDate: { type: Date }
  }
});

usersSchema.methods.setPassword = async function (password: string) {
  const { hash, salt, algo } = await hashPassword(password);
  this.pwHash = hash;
  this.pwSalt = salt;
  this.pwAlgo = algo;
};

usersSchema.methods.validPassword = function (password) {
  return verifyPassword(password, { hash: this.pwHash, salt: this.pwSalt, algo: this.pwAlgo });
};

usersSchema.methods.passwordNeedsUpgrade = function () {
  return this.pwAlgo !== 'scrypt';
};

usersSchema.methods.generateJwt = function () {
  return jwt.sign(
    { _id: this._id, email: this.email, name: this.name },
    mainConfig.jwt.secret as string,
    { algorithm: 'HS256', expiresIn: mainConfig.jwt.expiresIn as jwt.SignOptions['expiresIn'] }
  );
};

/** Starts a password reset. Returns the raw token (to be emailed); only its hash is stored. */
usersSchema.methods.resetPassword = function () {
  const token = generateResetToken();
  this.passwordReset = {
    token: hashResetToken(token),
    expirationDate: new Date(Date.now() + 60 * 60 * 1000)
  };
  return token;
};

usersSchema.methods.checkToken = function (token) {
  const reset = this.passwordReset;
  if (!reset?.token || !reset.expirationDate || typeof token !== 'string') return false;
  return reset.token === hashResetToken(token) && Date.now() <= reset.expirationDate.getTime();
};

usersSchema.methods.clearPasswordReset = function () {
  this.passwordReset = undefined;
};

usersSchema.methods.sendResetPasswordEmail = async function (token) {
  await emailService.sendEmail(this.email, null, emailService.templateIds.resetPassword, {
    resetPasswordUrl: `${mainConfig.clientUrl}/reset-password/${token}`
  });
};

export default mongoose.model('users', usersSchema);
