from typing import Any, Callable, override

import jsonpatch
from logfire import no_auto_trace


class AppendOperation(jsonpatch.PatchOperation):
    """Appends an object property or an array element by a new value."""

    def apply(self, obj):
        try:
            value = self.operation["value"]
        except KeyError as ex:
            raise jsonpatch.InvalidJsonPatch("The operation does not contain a 'value' member")

        subobj, part = self.pointer.to_last(obj)

        if part is None:
            return value

        if part == "-":
            raise InvalidJsonPatch("'path' with '-' can't be applied to 'replace' operation")

        if isinstance(subobj, jsonpatch.MutableSequence):
            if part >= len(subobj) or part < 0:
                raise jsonpatch.JsonPatchConflict("can't replace outside of list")

        elif isinstance(subobj, jsonpatch.MutableMapping):
            if part not in subobj:
                msg = "can't replace a non-existent object '{0}'".format(part)
                raise jsonpatch.JsonPatchConflict(msg)
        else:
            if part is None:
                raise TypeError("invalid document type {0}".format(type(subobj)))
            else:
                raise jsonpatch.JsonPatchConflict(
                    "unable to fully resolve json pointer {0}, part {1}".format(self.location, part)
                )

        subobj[part] += value
        return obj

    def _on_undo_remove(self, path, key):
        return key

    def _on_undo_add(self, path, key):
        return key


@no_auto_trace
class CustomDiffBuilder(jsonpatch.DiffBuilder):
    """Custom JSON Diff Builder to support append operation"""

    def _item_appended(self, path, key, item):
        self.insert(
            AppendOperation(
                {
                    "op": "append",
                    "path": jsonpatch._path_join(path, key),
                    "value": item,
                },
                pointer_cls=self.pointer_cls,
            )
        )

    @override
    def _compare_values(self, path, key, src, dst):
        if isinstance(src, jsonpatch.MutableMapping) and isinstance(dst, jsonpatch.MutableMapping):
            self._compare_dicts(jsonpatch._path_join(path, key), src, dst)

        elif isinstance(src, jsonpatch.MutableSequence) and isinstance(dst, jsonpatch.MutableSequence):
            self._compare_lists(jsonpatch._path_join(path, key), src, dst)

        # To ensure we catch changes to JSON, we can't rely on a simple
        # src == dst, because it would not recognize the difference between
        # 1 and True, among other things. Using json.dumps is the most
        # fool-proof way to ensure we catch type changes that matter to JSON
        # and ignore those that don't. The performance of this could be
        # improved by doing more direct type checks, but we'd need to be
        # careful to accept type changes that don't matter when JSONified.
        elif self.dumps(src) == self.dumps(dst):
            return

        elif type(dst) == str and type(src) == str and dst.startswith(src):
            self._item_appended(path, key, dst.replace(src, ""))

        else:
            self._item_replaced(path, key, dst)


@no_auto_trace
class CustomJsonPatch(jsonpatch.JsonPatch):
    """Custom JSON Patch with append operation"""

    operations = jsonpatch.MappingProxyType(
        {
            "remove": jsonpatch.RemoveOperation,
            "add": jsonpatch.AddOperation,
            "replace": jsonpatch.ReplaceOperation,
            "move": jsonpatch.MoveOperation,
            "test": jsonpatch.TestOperation,
            "copy": jsonpatch.CopyOperation,
            "append": AppendOperation,
        }
    )

    @classmethod
    def from_diff(
        cls,
        src: dict[str, Any],
        dst: dict[str, Any],
        optimization: bool = True,
        dumps: Callable[..., Any] | None = None,
        pointer_cls: type[jsonpatch.JsonPointer] = jsonpatch.JsonPointer,
    ):
        """Creates JsonPatch instance based on comparison of two document
        objects. Json patch would be created for `src` argument against `dst`
        one.

        :param src: Data source document object.
        :type src: dict

        :param dst: Data source document object.
        :type dst: dict

        :param dumps: A function of one argument that produces a serialized
                      JSON string.
        :type dumps: function

        :param pointer_cls: JSON pointer class to use.
        :type pointer_cls: Type[JsonPointer]

        :return: :class:`JsonPatch` instance.

        >>> src = {'foo': 'bar', 'numbers': [1, 3, 4, 8]}
        >>> dst = {'baz': 'qux', 'numbers': [1, 4, 7]}
        >>> patch = JsonPatch.from_diff(src, dst)
        >>> new = patch.apply(src)
        >>> new == dst
        True
        """
        json_dumper = dumps or cls.json_dumper
        builder = CustomDiffBuilder(src, dst, json_dumper, pointer_cls=pointer_cls)
        builder._compare_values("", None, src, dst)
        ops = list(builder.execute())
        return cls(ops, pointer_cls=pointer_cls)

    @override
    def to_string(self, dumps: Callable[..., Any] | None = None) -> str:
        """Returns patch set as JSON string."""
        return super().to_string(dumps)
