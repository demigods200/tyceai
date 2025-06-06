### 📘 **Explanation**

JSON Patch is a format for describing changes in a JSON document. By default, it supports operations like:

* `add`
* `remove`
* `replace`
* `move`
* `copy`
* `test`

However, in real-time content streaming—like LLM output—data is generated incrementally. If we use `replace`, we resend the **entire updated string** every time, even though only a small part has changed. This is inefficient.

To solve this, we introduce a custom operation called `append`, which transmits **only the new content** appended to the previous value. This makes JSON Patch more bandwidth-efficient, especially for large texts or documents streamed progressively.

---

```mermaid
sequenceDiagram
    participant Client
    participant Server

    Note over Client, Server: Streaming content incrementally

    Client->>Server: JSON Patch (add)<br>{"op": "add", "path": "/content", "value": "Hi"}

    Note over Server: Content = "Hi"

    Client->>Server: JSON Patch (replace)<br>{"op": "replace", "path": "/content", "value": "Hi, How are"}

    Note over Server: Replaces full string (inefficient)

    Client->>Server: JSON Patch (replace)<br>{"op": "replace", "path": "/content", "value": "Hi, How are you?"}

    Note over Server: Still replacing entire string

    Note over Client, Server: 🆕 With "append" operation

    Client->>Server: JSON Patch (add)<br>{"op": "add", "path": "/content", "value": "Hi"}

    Note over Server: Content = "Hi"

    Client->>Server: JSON Patch (append)<br>{"op": "append", "path": "/content", "value": ", How are"}

    Note over Server: Efficiently appends new part

    Client->>Server: JSON Patch (append)<br>{"op": "append", "path": "/content", "value": " you?"}

    Note over Server: Final content = "Hi, How are you?"
```

The custom jsonpatch exist in `custom_jsonpatch.py`. In which we have extended `JSONPatch` class to add the append operation
