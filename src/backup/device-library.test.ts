import type { PermissionResponse } from "expo-media-library";
import { Directory } from "expo-file-system";

import {
  getOriginalLocalUri,
  pickAndImportFolder,
  summarizeMediaPermission,
} from "./device-library";

jest.mock("expo-file-system", () => {
  const directories = new Set<string>();
  const deletedDirectories: string[] = [];
  const getUri = (parts: Array<string | { uri: string }>) =>
    parts.map((part) => (typeof part === "string" ? part : part.uri)).join("/");

  class MockDirectory {
    static pickDirectoryAsync = jest.fn();
    uri: string;
    entries: unknown[] = [];

    constructor(...parts: Array<string | MockDirectory | MockFile>) {
      this.uri = getUri(parts);
    }

    get name() {
      return this.uri.split("/").pop() ?? "";
    }

    get exists() {
      return directories.has(this.uri);
    }

    create() {
      directories.add(this.uri);
    }

    delete() {
      deletedDirectories.push(this.uri);
      directories.delete(this.uri);
    }

    list() {
      return this.entries;
    }
  }

  class MockFile {
    uri: string;

    constructor(...parts: Array<string | MockDirectory | MockFile>) {
      this.uri = getUri(parts);
    }

    get exists() {
      return false;
    }
  }

  return {
    Directory: MockDirectory,
    File: MockFile,
    Paths: { document: "file:///app-documents" },
    __deletedDirectories: deletedDirectories,
    __reset: () => {
      directories.clear();
      deletedDirectories.length = 0;
      MockDirectory.pickDirectoryAsync.mockReset();
    },
  };
});

const fileSystemMock = jest.requireMock("expo-file-system") as {
  Directory: typeof Directory & { pickDirectoryAsync: jest.Mock };
  __deletedDirectories: string[];
  __reset: () => void;
};

describe("summarizeMediaPermission", () => {
  it("reports limited photo-library access", () => {
    const result = summarizeMediaPermission(
      {
        granted: true,
        canAskAgain: true,
        expires: "never",
        status: "granted",
        accessPrivileges: "limited",
      } as PermissionResponse,
      ["photo"],
    );

    expect(result).toMatchObject({
      granted: true,
      access: "limited",
      requestedMediaTypes: ["photo"],
    });
  });

  describe("pickAndImportFolder", () => {
    beforeEach(() => fileSystemMock.__reset());

    it("reports cancellation only for Expo's documented native picker cancellation errors", async () => {
      fileSystemMock.Directory.pickDirectoryAsync.mockRejectedValue(
        new Error("The file picker was cancelled by the user"),
      );

      await expect(pickAndImportFolder()).resolves.toEqual({
        canceled: true,
        documents: [],
      });
    });

    it("propagates other picker errors", async () => {
      const pickerError = new Error("permission denied");
      fileSystemMock.Directory.pickDirectoryAsync.mockRejectedValue(pickerError);

      await expect(pickAndImportFolder()).rejects.toBe(pickerError);
    });

    it("removes the partial import and propagates a copy failure", async () => {
      const copyError = new Error("provider read failed");
      const source = new fileSystemMock.Directory("content://provider/tree") as Directory & {
        entries: unknown[];
      };
      source.entries = [
        {
          name: "broken.pdf",
          copy: jest.fn().mockRejectedValue(copyError),
        },
      ];
      fileSystemMock.Directory.pickDirectoryAsync.mockResolvedValue(source);

      await expect(pickAndImportFolder()).rejects.toBe(copyError);
      expect(fileSystemMock.__deletedDirectories).toEqual([
        "file:///app-documents/device-library/imports/tree",
      ]);
    });
  });

  describe("getOriginalLocalUri", () => {
    it("requests the original PhotoKit asset version", async () => {
      const asset = {
        getIsInCloud: jest.fn().mockResolvedValue(false),
        getUri: jest.fn().mockResolvedValue("file:///original.jpg"),
      };

      await expect(getOriginalLocalUri(asset as never)).resolves.toBe("file:///original.jpg");
      expect(asset.getUri).toHaveBeenCalledWith({ version: "original" });
    });
  });

  it("reports full access when the platform omits accessPrivileges", () => {
    const result = summarizeMediaPermission({
      granted: true,
      canAskAgain: true,
      expires: "never",
      status: "granted",
    } as PermissionResponse);

    expect(result.access).toBe("full");
    expect(result.requestedMediaTypes).toEqual(["photo", "video"]);
  });

  it("does not mistake denied or explicitly empty access for full access", () => {
    const denied = summarizeMediaPermission({
      granted: false,
      canAskAgain: false,
      expires: "never",
      status: "denied",
    } as PermissionResponse);
    const empty = summarizeMediaPermission({
      granted: true,
      canAskAgain: true,
      expires: "never",
      status: "granted",
      accessPrivileges: "none",
    } as PermissionResponse);

    expect(denied.access).toBe("none");
    expect(empty.access).toBe("none");
    expect(empty.granted).toBe(false);
  });
});
