from uuid import UUID

from fastapi import status
from sqlalchemy import text

from app.utils.constants import TEST_USER_ID


class TestKnowledgeBaseDocumentEndpoints:
    """Integration tests for knowledge base document endpoints using real database."""

    async def test_create_folder_success(self, test_client, auth_headers, transient_db_session):
        """Test successful folder creation with automatic cleanup."""
        payload = {"path": "documents/test-folder", "recursive": True}

        response = test_client.post("/kb-document/folder", json=payload, headers=auth_headers)

        assert response.status_code == status.HTTP_200_OK
        response_data = response.json()
        assert "folder_id" in response_data
        assert response_data["virtual_path"] == "documents/test-folder/"

        result = await transient_db_session.execute(
            text(
                """
                SELECT id, virtual_path, user_id
                FROM knowledge_base_document_new
                WHERE id = :folder_id
            """
            ),
            {"folder_id": response_data["folder_id"]},
        )
        row = result.fetchone()

        assert row is not None
        assert row.virtual_path == "documents/test-folder/"
        assert row.user_id == UUID(TEST_USER_ID)

    def test_create_folder_invalid_path(self, test_client, auth_headers):
        """Test folder creation with invalid path."""
        payload = {"path": "documents/../../../etc/passwd", "recursive": True}
        response = test_client.post("/kb-document/folder", json=payload, headers=auth_headers)

        # Should reject path traversal
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "Path traversal attempts" in response.json()["detail"]

        payload = {"path": "some/random/path/doc.tc", "recursive": True}
        response = test_client.post("/kb-document/folder", json=payload, headers=auth_headers)

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "Path must be within the allowable folders!" in response.json()["detail"]
