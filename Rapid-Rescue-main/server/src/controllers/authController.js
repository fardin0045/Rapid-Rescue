import bcrypt from 'bcryptjs';
import { User, Provider, Session, Driver } from '../models/index.js';
import { registrationSchema, loginSchema } from '../validation/authSchemas.js';
import { check } from '../services/domain.js';
import { loginSession, hash } from '../middleware/auth.js';

export async function register(req, res, next) {
      try {
        const data = registrationSchema.parse(req.body);

        const email = data.email.trim().toLowerCase();

        const existing = await User.findOne({
          email,
        });

        check(
          !existing,
          409,
          "An account with this email already exists",
        );

        const passwordHash = await bcrypt.hash(
          data.password,
          12,
        );

        const user = await User.create({
          name: data.name,
          email,
          passwordHash,
          role: data.role,
          active: true,
        });

        if (user.role === "provider") {
          await Provider.create({
            ownerUserId: user._id,
            name: `${user.name} Ambulance Service`,
            status: "pending",
            demo: false,
          });
        }

        const session = await loginSession(user, res);

        return res.status(201).json(session);
      } catch (error) {
        next(error);
      }
}

export async function login(req, res, next) {
      try {
        const data = loginSchema.parse(req.body);

        const user = await User.findOne({
          email: data.email.trim().toLowerCase(),
          active: true,
        }).select("+passwordHash");

        const validPassword = user
          ? await bcrypt.compare(
              data.password,
              user.passwordHash,
            )
          : false;

        check(
          validPassword,
          401,
          "Email or password is incorrect",
        );

        // A provider-created driver cannot sign in before approval.
        if (user.role === 'driver') {
          const driver = await Driver.findOne({ userId: user._id })
            .populate('providerId', 'status');
          check(
            driver?.approval === 'approved' &&
              driver.providerId?.status === 'approved',
            403,
            'Your driver account is awaiting approval or is currently unavailable',
          );
        }

        // Remove any previous browser session.
        if (req.cookies.rr_session) {
          await Session.deleteOne({
            tokenHash: hash(req.cookies.rr_session),
          });
        }

        const session = await loginSession(user, res);

        return res.json(session);
      } catch (error) {
        next(error);
      }
}

export async function logout(req, res, next) {
      try {
        const token = req.cookies.rr_session;

        if (token) {
          await Session.deleteOne({
            tokenHash: hash(token),
          });
        }

        res.clearCookie("rr_session", {
          httpOnly: true,
          sameSite: "strict",
          secure:
            process.env.NODE_ENV === "production",
        });

        return res.json({ ok: true });
      } catch (error) {
        next(error);
      }
}

export function me(req, res) {
      res.json({
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
      });
}
