export const ApiCall = async (url, method = 'GET', body = null) => {
    const response = await fetch(url, {
        method,
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
        },
        body: body == null ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let data;
    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        data = { raw: text };
    }

    if (!response.ok || (data && data.success === false)) {
        throw new Error((data && (data.message || data.detail || data.error)) || `Request failed (HTTP ${response.status})`);
    }
    return data;
}