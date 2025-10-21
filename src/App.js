import React, { useState, useEffect } from "react";
import {
  Shield,
  Key,
  Download,
  Upload,
  Trash2,
  CheckCircle,
  XCircle,
  AlertCircle,
} from "lucide-react";

import TokenVault from "./tokenVault.service.js";

const App = () => {
  const [vault] = useState(() => new TokenVault("http://localhost:8088"));
  const [isRegistered, setIsRegistered] = useState(false);
  const [deviceId, setDeviceId] = useState(null);
  const [tokens, setTokens] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  // Форма для токенов
  const [accessToken, setAccessToken] = useState("");
  const [refreshToken, setRefreshToken] = useState("");
  const [userId, setUserId] = useState("");

  useEffect(() => {
    initVault();
  }, []);

  const initVault = async () => {
    try {
      setLoading(true);
      const result = await vault.init();
      setIsRegistered(result.isRegistered);
      setDeviceId(result.deviceId);

      if (result.isRegistered) {
        showMessage("success", `Устройство загружено: ${result.deviceId}`);
      } else {
        showMessage("info", "Необходима регистрация устройства");
      }
    } catch (error) {
      showMessage("error", `Ошибка инициализации: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!accessToken || !refreshToken) {
      showMessage("error", "Введите токены");
      return;
    }

    try {
      setLoading(true);
      const tokensData = {
        accessToken,
        refreshToken,
      };

      const result = await vault.register(tokensData, userId || null);
      setIsRegistered(true);
      setDeviceId(result.deviceId);
      setTokens(tokensData);
      showMessage("success", `Устройство зарегистрировано: ${result.deviceId}`);

      // Очистка формы
      setAccessToken("");
      setRefreshToken("");
      setUserId("");
    } catch (error) {
      showMessage("error", `Ошибка регистрации: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRetrieve = async () => {
    try {
      setLoading(true);
      const retrievedTokens = await vault.retrieveTokens();
      setTokens(retrievedTokens);
      showMessage("success", "Токены получены с сервера");
    } catch (error) {
      showMessage("error", `Ошибка получения токенов: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async () => {
    if (!accessToken || !refreshToken) {
      showMessage("error", "Введите новые токены");
      return;
    }

    try {
      setLoading(true);
      const newTokens = {
        accessToken,
        refreshToken,
      };

      await vault.updateTokens(newTokens);
      setTokens(newTokens);
      showMessage("success", "Токены обновлены на сервере");

      // Очистка формы
      setAccessToken("");
      setRefreshToken("");
    } catch (error) {
      showMessage("error", `Ошибка обновления: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Удалить устройство и все токены?")) return;

    try {
      setLoading(true);
      await vault.deleteDevice();
      setIsRegistered(false);
      setDeviceId(null);
      setTokens(null);
      showMessage("success", "Устройство удалено");
    } catch (error) {
      showMessage("error", `Ошибка удаления: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const showMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: "", text: "" }), 5000);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <Shield className="w-16 h-16 text-purple-400" />
          </div>
          <h1 className="text-4xl font-bold text-white mb-2">Token Vault</h1>
          <p className="text-gray-400">
            Безопасное хранение токенов с криптографической защитой
          </p>
        </div>

        {/* Status */}
        <div className="bg-gray-800 rounded-lg p-6 mb-6 border border-gray-700">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Статус устройства
              </h3>
              <div className="flex items-center gap-2">
                {isRegistered ? (
                  <>
                    <CheckCircle className="w-5 h-5 text-green-400" />
                    <span className="text-green-400">Зарегистрировано</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5 text-red-400" />
                    <span className="text-red-400">Не зарегистрировано</span>
                  </>
                )}
              </div>
              {deviceId && (
                <p className="text-gray-400 text-sm mt-2">
                  Device ID: {deviceId}
                </p>
              )}
            </div>
            {loading && (
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-400"></div>
            )}
          </div>
        </div>

        {/* Message */}
        {message.text && (
          <div
            className={`rounded-lg p-4 mb-6 border ${
              message.type === "success"
                ? "bg-green-900/20 border-green-700 text-green-400"
                : message.type === "error"
                ? "bg-red-900/20 border-red-700 text-red-400"
                : "bg-blue-900/20 border-blue-700 text-blue-400"
            }`}
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              <span>{message.text}</span>
            </div>
          </div>
        )}

        {/* Registration Form */}
        {!isRegistered && (
          <div className="bg-gray-800 rounded-lg p-6 mb-6 border border-gray-700">
            <h3 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
              <Key className="w-5 h-5" />
              Регистрация устройства
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-gray-300 mb-2">
                  User ID (опционально)
                </label>
                <input
                  type="text"
                  value={userId}
                  onChange={e => setUserId(e.target.value)}
                  placeholder="user123"
                  className="w-full bg-gray-700 text-white rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-gray-300 mb-2">Access Token</label>
                <input
                  type="text"
                  value={accessToken}
                  onChange={e => setAccessToken(e.target.value)}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  className="w-full bg-gray-700 text-white rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-gray-300 mb-2">
                  Refresh Token
                </label>
                <input
                  type="text"
                  value={refreshToken}
                  onChange={e => setRefreshToken(e.target.value)}
                  placeholder="refresh_token_here..."
                  className="w-full bg-gray-700 text-white rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <button
                onClick={handleRegister}
                disabled={loading}
                className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white rounded-lg px-6 py-3 font-semibold transition-colors"
              >
                Зарегистрировать устройство
              </button>
            </div>
          </div>
        )}

        {/* Actions */}
        {isRegistered && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <button
                onClick={handleRetrieve}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white rounded-lg px-6 py-3 font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-5 h-5" />
                Получить токены
              </button>

              <button
                onClick={handleUpdate}
                disabled={loading}
                className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white rounded-lg px-6 py-3 font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <Upload className="w-5 h-5" />
                Обновить токены
              </button>

              <button
                onClick={handleDelete}
                disabled={loading}
                className="bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white rounded-lg px-6 py-3 font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <Trash2 className="w-5 h-5" />
                Удалить устройство
              </button>
            </div>

            {/* Update Form */}
            <div className="bg-gray-800 rounded-lg p-6 mb-6 border border-gray-700">
              <h3 className="text-xl font-semibold text-white mb-4">
                Обновить токены
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-gray-300 mb-2">
                    Новый Access Token
                  </label>
                  <input
                    type="text"
                    value={accessToken}
                    onChange={e => setAccessToken(e.target.value)}
                    placeholder="Введите новый access token..."
                    className="w-full bg-gray-700 text-white rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-gray-300 mb-2">
                    Новый Refresh Token
                  </label>
                  <input
                    type="text"
                    value={refreshToken}
                    onChange={e => setRefreshToken(e.target.value)}
                    placeholder="Введите новый refresh token..."
                    className="w-full bg-gray-700 text-white rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {/* Tokens Display */}
        {tokens && (
          <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
            <h3 className="text-xl font-semibold text-white mb-4">
              Текущие токены
            </h3>
            <div className="space-y-3">
              <div>
                <p className="text-gray-400 text-sm mb-1">Access Token:</p>
                <p className="text-green-400 font-mono text-sm break-all bg-gray-900 p-3 rounded">
                  {tokens.accessToken}
                </p>
              </div>
              <div>
                <p className="text-gray-400 text-sm mb-1">Refresh Token:</p>
                <p className="text-blue-400 font-mono text-sm break-all bg-gray-900 p-3 rounded">
                  {tokens.refreshToken}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Info */}
        <div className="mt-8 bg-gray-800/50 rounded-lg p-6 border border-gray-700">
          <h4 className="text-white font-semibold mb-2">
            🔒 Как это работает?
          </h4>
          <ul className="text-gray-400 text-sm space-y-2">
            <li>• Токены шифруются AES-256-GCM и хранятся в PostgreSQL</li>
            <li>• Приватный ключ ECDSA хранится только в IndexedDB браузера</li>
            <li>• Каждый запрос подписывается криптографической подписью</li>
            <li>• Browser fingerprinting для дополнительной защиты</li>
            <li>
              • Устройства автоматически удаляются через 30 дней неактивности
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default App;
