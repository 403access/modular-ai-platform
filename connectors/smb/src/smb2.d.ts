declare module '@marsaud/smb2' {
  type Smb2Options = {
    share: string;
    domain?: string;
    username?: string;
    password?: string;
    port?: number;
    autoCloseTimeout?: number;
  };
  type Smb2Stat = {
    isDirectory(): boolean;
    size: number;
    mtime: Date;
  };
  export default class SMB2 {
    constructor(options: Smb2Options);
    readdir(path: string): Promise<string[]>;
    stat(path: string): Promise<Smb2Stat>;
    readFile(path: string): Promise<Buffer>;
    exists(path: string): Promise<boolean>;
    disconnect(): void;
  }
}
