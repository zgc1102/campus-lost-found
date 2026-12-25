# -*- coding: utf-8 -*-
"""阿里云号码认证服务（短信认证）封装。

使用平台赠送签名/模板，验证码由阿里云生成并校验，不在本地保存验证码。
"""
import json
import os
import re

TEMPLATES = {
    "register": "ALIYUN_DYPNS_TEMPLATE_LOGIN",
    "reset": "ALIYUN_DYPNS_TEMPLATE_RESET",
}


def _config():
    ak = (os.environ.get("ALIYUN_DYPNS_ACCESS_KEY_ID") or "").strip()
    sk = (os.environ.get("ALIYUN_DYPNS_ACCESS_KEY_SECRET") or "").strip()
    sign = (os.environ.get("ALIYUN_DYPNS_SIGN_NAME") or "").strip()
    if not ak or not sk or not sign:
        return None
    return ak, sk, sign


def _client(ak, sk):
    from alibabacloud_tea_openapi import models as open_api_models
    from alibabacloud_dypnsapi20170525.client import Client

    config = open_api_models.Config(
        access_key_id=ak,
        access_key_secret=sk,
        endpoint="dypnsapi.aliyuncs.com",
        read_timeout=15000,
        connect_timeout=10000,
    )
    return Client(config)


def _provider_error(exc):
    text = str(exc)
    code = ""
    message = text[:300]
    m = re.search(r"code:\s*(\d+)\s*,\s*([^\n]+)", text)
    if m:
        message = m.group(2).strip()[:200]
    m2 = re.search(r"Error:\s*([A-Za-z0-9_.-]+)", text)
    if m2:
        code = m2.group(1)
    return code, message


def send_code(phone, purpose, return_verify_code=False):
    """发送 6 位数字验证码。返回 dict(ok, providerCode, providerMessage, verifyCode)。"""
    cfg = _config()
    if not cfg:
        return {"ok": False, "providerCode": "CONFIG", "providerMessage": "短信服务未配置"}
    env_key = TEMPLATES.get(purpose)
    if not env_key:
        return {"ok": False, "providerCode": "PURPOSE", "providerMessage": "验证码用途不正确"}
    template_code = (os.environ.get(env_key) or "").strip()
    if not template_code:
        return {"ok": False, "providerCode": "CONFIG", "providerMessage": "短信模板未配置"}
    out_id = "sg_" + purpose
    try:
        from alibabacloud_dypnsapi20170525 import models
        from alibabacloud_tea_util import models as util_models

        ak, sk, sign = cfg
        client = _client(ak, sk)
        req = models.SendSmsVerifyCodeRequest(
            phone_number=phone,
            sign_name=sign,
            template_code=template_code,
            template_param=json.dumps({"code": "##code##", "min": "5"}, ensure_ascii=False),
            out_id=out_id,
            country_code="86",
            code_length=6,
            code_type=1,
            valid_time=300,
            duplicate_policy=1,
            interval=60,
            return_verify_code=bool(return_verify_code),
        )
        resp = client.send_sms_verify_code_with_options(req, util_models.RuntimeOptions())
        body = resp.body
        if not body or not body.success or body.code != "OK":
            return {
                "ok": False,
                "providerCode": (body.code if body else "") or "PROVIDER",
                "providerMessage": (body.message if body else "") or "短信发送失败",
            }
        code = (body.model.verify_code if getattr(body, "model", None) else "") or ""
        return {"ok": True, "providerCode": "OK", "providerMessage": "OK", "verifyCode": code}
    except Exception as exc:
        code, message = _provider_error(exc)
        return {"ok": False, "providerCode": code or "EXCEPTION", "providerMessage": message}


def check_code(phone, verify_code, purpose):
    """通过阿里云校验验证码，返回 dict(ok, providerCode, providerMessage)。"""
    cfg = _config()
    if not cfg:
        return {"ok": False, "providerCode": "CONFIG", "providerMessage": "短信服务未配置"}
    try:
        from alibabacloud_dypnsapi20170525 import models
        from alibabacloud_tea_util import models as util_models

        ak, sk, _sign = cfg
        client = _client(ak, sk)
        req = models.CheckSmsVerifyCodeRequest(
            phone_number=phone,
            verify_code=verify_code,
            out_id="sg_" + purpose,
            country_code="86",
            case_auth_policy=1,
        )
        resp = client.check_sms_verify_code_with_options(req, util_models.RuntimeOptions())
        body = resp.body
        result = (body.model.verify_result if getattr(body, "model", None) else "") or ""
        if body and body.success and body.code == "OK" and result == "PASS":
            return {"ok": True, "providerCode": "OK", "providerMessage": "PASS"}
        return {
            "ok": False,
            "providerCode": (body.code if body else "") or "CHECK_FAILED",
            "providerMessage": result or ((body.message if body else "") or "验证码错误或已过期"),
        }
    except Exception as exc:
        code, message = _provider_error(exc)
        return {"ok": False, "providerCode": code or "EXCEPTION", "providerMessage": message}
