// Generated from TaskDSL.g4 by ANTLR 4.9.2
// jshint ignore: start
import antlr4 from 'antlr4';
import TaskDSLVisitor from './TaskDSLVisitor.js';


const serializedATN = ["\u0003\u608b\ua72a\u8133\ub9ed\u417c\u3be7\u7786",
    "\u5964\u0003\u0018d\u0004\u0002\t\u0002\u0004\u0003\t\u0003\u0004\u0004",
    "\t\u0004\u0004\u0005\t\u0005\u0004\u0006\t\u0006\u0004\u0007\t\u0007",
    "\u0004\b\t\b\u0004\t\t\t\u0004\n\t\n\u0004\u000b\t\u000b\u0004\f\t\f",
    "\u0004\r\t\r\u0004\u000e\t\u000e\u0004\u000f\t\u000f\u0003\u0002\u0003",
    "\u0002\u0003\u0002\u0003\u0003\u0003\u0003\u0003\u0003\u0003\u0003\u0003",
    "\u0003\u0003\u0003\u0003\u0003\u0003\u0003\u0005\u0003*\n\u0003\u0003",
    "\u0004\u0003\u0004\u0003\u0004\u0007\u0004/\n\u0004\f\u0004\u000e\u0004",
    "2\u000b\u0004\u0003\u0005\u0003\u0005\u0003\u0006\u0003\u0006\u0003",
    "\u0006\u0003\u0007\u0003\u0007\u0003\u0007\u0006\u0007<\n\u0007\r\u0007",
    "\u000e\u0007=\u0003\b\u0003\b\u0003\b\u0003\t\u0003\t\u0003\t\u0003",
    "\n\u0003\n\u0003\n\u0003\u000b\u0003\u000b\u0006\u000bK\n\u000b\r\u000b",
    "\u000e\u000bL\u0003\f\u0003\f\u0003\f\u0005\fR\n\f\u0003\r\u0003\r\u0003",
    "\r\u0003\r\u0003\r\u0003\r\u0005\rZ\n\r\u0003\u000e\u0003\u000e\u0003",
    "\u000e\u0003\u000e\u0005\u000e`\n\u000e\u0003\u000f\u0003\u000f\u0003",
    "\u000f\u0002\u0002\u0010\u0002\u0004\u0006\b\n\f\u000e\u0010\u0012\u0014",
    "\u0016\u0018\u001a\u001c\u0002\u0003\u0003\u0002\u000f\u0011\u0002e",
    "\u0002\u001e\u0003\u0002\u0002\u0002\u0004)\u0003\u0002\u0002\u0002",
    "\u0006+\u0003\u0002\u0002\u0002\b3\u0003\u0002\u0002\u0002\n5\u0003",
    "\u0002\u0002\u0002\f8\u0003\u0002\u0002\u0002\u000e?\u0003\u0002\u0002",
    "\u0002\u0010B\u0003\u0002\u0002\u0002\u0012E\u0003\u0002\u0002\u0002",
    "\u0014H\u0003\u0002\u0002\u0002\u0016Q\u0003\u0002\u0002\u0002\u0018",
    "Y\u0003\u0002\u0002\u0002\u001a_\u0003\u0002\u0002\u0002\u001ca\u0003",
    "\u0002\u0002\u0002\u001e\u001f\u0005\u0004\u0003\u0002\u001f \u0007",
    "\u0002\u0002\u0003 \u0003\u0003\u0002\u0002\u0002!*\u0005\u0006\u0004",
    "\u0002\"*\u0005\b\u0005\u0002#*\u0005\n\u0006\u0002$*\u0005\f\u0007",
    "\u0002%*\u0005\u000e\b\u0002&*\u0005\u0010\t\u0002\'*\u0005\u0012\n",
    "\u0002(*\u0005\u0014\u000b\u0002)!\u0003\u0002\u0002\u0002)\"\u0003",
    "\u0002\u0002\u0002)#\u0003\u0002\u0002\u0002)$\u0003\u0002\u0002\u0002",
    ")%\u0003\u0002\u0002\u0002)&\u0003\u0002\u0002\u0002)\'\u0003\u0002",
    "\u0002\u0002)(\u0003\u0002\u0002\u0002*\u0005\u0003\u0002\u0002\u0002",
    "+,\u0007\u0003\u0002\u0002,0\u0007\u0016\u0002\u0002-/\u0005\u0016\f",
    "\u0002.-\u0003\u0002\u0002\u0002/2\u0003\u0002\u0002\u00020.\u0003\u0002",
    "\u0002\u000201\u0003\u0002\u0002\u00021\u0007\u0003\u0002\u0002\u0002",
    "20\u0003\u0002\u0002\u000234\u0007\u0004\u0002\u00024\t\u0003\u0002",
    "\u0002\u000256\u0007\u0005\u0002\u000267\u0007\u0015\u0002\u00027\u000b",
    "\u0003\u0002\u0002\u000289\u0007\u0006\u0002\u00029;\u0007\u0015\u0002",
    "\u0002:<\u0005\u0018\r\u0002;:\u0003\u0002\u0002\u0002<=\u0003\u0002",
    "\u0002\u0002=;\u0003\u0002\u0002\u0002=>\u0003\u0002\u0002\u0002>\r",
    "\u0003\u0002\u0002\u0002?@\u0007\u0007\u0002\u0002@A\u0007\u0015\u0002",
    "\u0002A\u000f\u0003\u0002\u0002\u0002BC\u0007\b\u0002\u0002CD\u0007",
    "\u0015\u0002\u0002D\u0011\u0003\u0002\u0002\u0002EF\u0007\t\u0002\u0002",
    "FG\u0007\u0015\u0002\u0002G\u0013\u0003\u0002\u0002\u0002HJ\u0007\n",
    "\u0002\u0002IK\u0005\u001c\u000f\u0002JI\u0003\u0002\u0002\u0002KL\u0003",
    "\u0002\u0002\u0002LJ\u0003\u0002\u0002\u0002LM\u0003\u0002\u0002\u0002",
    "M\u0015\u0003\u0002\u0002\u0002NR\u0007\u0011\u0002\u0002OR\u0005\u001a",
    "\u000e\u0002PR\u0007\u0012\u0002\u0002QN\u0003\u0002\u0002\u0002QO\u0003",
    "\u0002\u0002\u0002QP\u0003\u0002\u0002\u0002R\u0017\u0003\u0002\u0002",
    "\u0002SZ\u0007\u0016\u0002\u0002TZ\u0005\u0016\f\u0002UV\u0007\r\u0002",
    "\u0002VZ\u0007\f\u0002\u0002WX\u0007\r\u0002\u0002XZ\u0007\u000e\u0002",
    "\u0002YS\u0003\u0002\u0002\u0002YT\u0003\u0002\u0002\u0002YU\u0003\u0002",
    "\u0002\u0002YW\u0003\u0002\u0002\u0002Z\u0019\u0003\u0002\u0002\u0002",
    "[\\\u0007\u000b\u0002\u0002\\`\u0007\u0014\u0002\u0002]^\u0007\f\u0002",
    "\u0002^`\u0007\u0013\u0002\u0002_[\u0003\u0002\u0002\u0002_]\u0003\u0002",
    "\u0002\u0002`\u001b\u0003\u0002\u0002\u0002ab\t\u0002\u0002\u0002b\u001d",
    "\u0003\u0002\u0002\u0002\t)0=LQY_"].join("");


const atn = new antlr4.atn.ATNDeserializer().deserialize(serializedATN);

const decisionsToDFA = atn.decisionToState.map( (ds, index) => new antlr4.dfa.DFA(ds, index) );

const sharedContextCache = new antlr4.PredictionContextCache();

export default class TaskDSLParser extends antlr4.Parser {

    static grammarFileName = "TaskDSL.g4";
    static literalNames = [ null, "'add'", "'list'", "'show'", "'edit'", 
                            "'done'", "'reopen'", "'remove'", "'filter'", 
                            "'in'", "'due'", "'no'", "'tags'", "'pending'", 
                            "'completed'" ];
    static symbolicNames = [ null, "ADD", "LIST", "SHOW", "EDIT", "DONE", 
                             "REOPEN", "REMOVE", "FILTER", "IN", "DUE", 
                             "NO", "TAGS", "PENDING", "COMPLETED", "PRIORITY", 
                             "TAG", "DATE", "DURATION", "INTEGER", "STRING", 
                             "IDENTIFIER", "WS" ];
    static ruleNames = [ "program", "command", "addTask", "listTasks", "showTask", 
                         "editTask", "completeTask", "reopenTask", "removeTask", 
                         "filterTasks", "addModifier", "editModifier", "deadline", 
                         "filterCondition" ];

    constructor(input) {
        super(input);
        this._interp = new antlr4.atn.ParserATNSimulator(this, atn, decisionsToDFA, sharedContextCache);
        this.ruleNames = TaskDSLParser.ruleNames;
        this.literalNames = TaskDSLParser.literalNames;
        this.symbolicNames = TaskDSLParser.symbolicNames;
    }

    get atn() {
        return atn;
    }



	program() {
	    let localctx = new ProgramContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 0, TaskDSLParser.RULE_program);
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 28;
	        this.command();
	        this.state = 29;
	        this.match(TaskDSLParser.EOF);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	command() {
	    let localctx = new CommandContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 2, TaskDSLParser.RULE_command);
	    try {
	        this.state = 39;
	        this._errHandler.sync(this);
	        switch(this._input.LA(1)) {
	        case TaskDSLParser.ADD:
	            this.enterOuterAlt(localctx, 1);
	            this.state = 31;
	            this.addTask();
	            break;
	        case TaskDSLParser.LIST:
	            this.enterOuterAlt(localctx, 2);
	            this.state = 32;
	            this.listTasks();
	            break;
	        case TaskDSLParser.SHOW:
	            this.enterOuterAlt(localctx, 3);
	            this.state = 33;
	            this.showTask();
	            break;
	        case TaskDSLParser.EDIT:
	            this.enterOuterAlt(localctx, 4);
	            this.state = 34;
	            this.editTask();
	            break;
	        case TaskDSLParser.DONE:
	            this.enterOuterAlt(localctx, 5);
	            this.state = 35;
	            this.completeTask();
	            break;
	        case TaskDSLParser.REOPEN:
	            this.enterOuterAlt(localctx, 6);
	            this.state = 36;
	            this.reopenTask();
	            break;
	        case TaskDSLParser.REMOVE:
	            this.enterOuterAlt(localctx, 7);
	            this.state = 37;
	            this.removeTask();
	            break;
	        case TaskDSLParser.FILTER:
	            this.enterOuterAlt(localctx, 8);
	            this.state = 38;
	            this.filterTasks();
	            break;
	        default:
	            throw new antlr4.error.NoViableAltException(this);
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	addTask() {
	    let localctx = new AddTaskContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 4, TaskDSLParser.RULE_addTask);
	    var _la = 0; // Token type
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 41;
	        this.match(TaskDSLParser.ADD);
	        this.state = 42;
	        this.match(TaskDSLParser.STRING);
	        this.state = 46;
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        while((((_la) & ~0x1f) == 0 && ((1 << _la) & ((1 << TaskDSLParser.IN) | (1 << TaskDSLParser.DUE) | (1 << TaskDSLParser.PRIORITY) | (1 << TaskDSLParser.TAG))) !== 0)) {
	            this.state = 43;
	            this.addModifier();
	            this.state = 48;
	            this._errHandler.sync(this);
	            _la = this._input.LA(1);
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	listTasks() {
	    let localctx = new ListTasksContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 6, TaskDSLParser.RULE_listTasks);
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 49;
	        this.match(TaskDSLParser.LIST);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	showTask() {
	    let localctx = new ShowTaskContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 8, TaskDSLParser.RULE_showTask);
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 51;
	        this.match(TaskDSLParser.SHOW);
	        this.state = 52;
	        this.match(TaskDSLParser.INTEGER);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	editTask() {
	    let localctx = new EditTaskContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 10, TaskDSLParser.RULE_editTask);
	    var _la = 0; // Token type
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 54;
	        this.match(TaskDSLParser.EDIT);
	        this.state = 55;
	        this.match(TaskDSLParser.INTEGER);
	        this.state = 57; 
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        do {
	            this.state = 56;
	            this.editModifier();
	            this.state = 59; 
	            this._errHandler.sync(this);
	            _la = this._input.LA(1);
	        } while((((_la) & ~0x1f) == 0 && ((1 << _la) & ((1 << TaskDSLParser.IN) | (1 << TaskDSLParser.DUE) | (1 << TaskDSLParser.NO) | (1 << TaskDSLParser.PRIORITY) | (1 << TaskDSLParser.TAG) | (1 << TaskDSLParser.STRING))) !== 0));
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	completeTask() {
	    let localctx = new CompleteTaskContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 12, TaskDSLParser.RULE_completeTask);
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 61;
	        this.match(TaskDSLParser.DONE);
	        this.state = 62;
	        this.match(TaskDSLParser.INTEGER);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	reopenTask() {
	    let localctx = new ReopenTaskContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 14, TaskDSLParser.RULE_reopenTask);
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 64;
	        this.match(TaskDSLParser.REOPEN);
	        this.state = 65;
	        this.match(TaskDSLParser.INTEGER);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	removeTask() {
	    let localctx = new RemoveTaskContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 16, TaskDSLParser.RULE_removeTask);
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 67;
	        this.match(TaskDSLParser.REMOVE);
	        this.state = 68;
	        this.match(TaskDSLParser.INTEGER);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	filterTasks() {
	    let localctx = new FilterTasksContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 18, TaskDSLParser.RULE_filterTasks);
	    var _la = 0; // Token type
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 70;
	        this.match(TaskDSLParser.FILTER);
	        this.state = 72; 
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        do {
	            this.state = 71;
	            this.filterCondition();
	            this.state = 74; 
	            this._errHandler.sync(this);
	            _la = this._input.LA(1);
	        } while((((_la) & ~0x1f) == 0 && ((1 << _la) & ((1 << TaskDSLParser.PENDING) | (1 << TaskDSLParser.COMPLETED) | (1 << TaskDSLParser.PRIORITY))) !== 0));
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	addModifier() {
	    let localctx = new AddModifierContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 20, TaskDSLParser.RULE_addModifier);
	    try {
	        this.state = 79;
	        this._errHandler.sync(this);
	        switch(this._input.LA(1)) {
	        case TaskDSLParser.PRIORITY:
	            this.enterOuterAlt(localctx, 1);
	            this.state = 76;
	            this.match(TaskDSLParser.PRIORITY);
	            break;
	        case TaskDSLParser.IN:
	        case TaskDSLParser.DUE:
	            this.enterOuterAlt(localctx, 2);
	            this.state = 77;
	            this.deadline();
	            break;
	        case TaskDSLParser.TAG:
	            this.enterOuterAlt(localctx, 3);
	            this.state = 78;
	            this.match(TaskDSLParser.TAG);
	            break;
	        default:
	            throw new antlr4.error.NoViableAltException(this);
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	editModifier() {
	    let localctx = new EditModifierContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 22, TaskDSLParser.RULE_editModifier);
	    try {
	        this.state = 87;
	        this._errHandler.sync(this);
	        var la_ = this._interp.adaptivePredict(this._input,5,this._ctx);
	        switch(la_) {
	        case 1:
	            this.enterOuterAlt(localctx, 1);
	            this.state = 81;
	            this.match(TaskDSLParser.STRING);
	            break;

	        case 2:
	            this.enterOuterAlt(localctx, 2);
	            this.state = 82;
	            this.addModifier();
	            break;

	        case 3:
	            this.enterOuterAlt(localctx, 3);
	            this.state = 83;
	            this.match(TaskDSLParser.NO);
	            this.state = 84;
	            this.match(TaskDSLParser.DUE);
	            break;

	        case 4:
	            this.enterOuterAlt(localctx, 4);
	            this.state = 85;
	            this.match(TaskDSLParser.NO);
	            this.state = 86;
	            this.match(TaskDSLParser.TAGS);
	            break;

	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	deadline() {
	    let localctx = new DeadlineContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 24, TaskDSLParser.RULE_deadline);
	    try {
	        this.state = 93;
	        this._errHandler.sync(this);
	        switch(this._input.LA(1)) {
	        case TaskDSLParser.IN:
	            this.enterOuterAlt(localctx, 1);
	            this.state = 89;
	            this.match(TaskDSLParser.IN);
	            this.state = 90;
	            this.match(TaskDSLParser.DURATION);
	            break;
	        case TaskDSLParser.DUE:
	            this.enterOuterAlt(localctx, 2);
	            this.state = 91;
	            this.match(TaskDSLParser.DUE);
	            this.state = 92;
	            this.match(TaskDSLParser.DATE);
	            break;
	        default:
	            throw new antlr4.error.NoViableAltException(this);
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	filterCondition() {
	    let localctx = new FilterConditionContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 26, TaskDSLParser.RULE_filterCondition);
	    var _la = 0; // Token type
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 95;
	        _la = this._input.LA(1);
	        if(!((((_la) & ~0x1f) == 0 && ((1 << _la) & ((1 << TaskDSLParser.PENDING) | (1 << TaskDSLParser.COMPLETED) | (1 << TaskDSLParser.PRIORITY))) !== 0))) {
	        this._errHandler.recoverInline(this);
	        }
	        else {
	        	this._errHandler.reportMatch(this);
	            this.consume();
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}


}

TaskDSLParser.EOF = antlr4.Token.EOF;
TaskDSLParser.ADD = 1;
TaskDSLParser.LIST = 2;
TaskDSLParser.SHOW = 3;
TaskDSLParser.EDIT = 4;
TaskDSLParser.DONE = 5;
TaskDSLParser.REOPEN = 6;
TaskDSLParser.REMOVE = 7;
TaskDSLParser.FILTER = 8;
TaskDSLParser.IN = 9;
TaskDSLParser.DUE = 10;
TaskDSLParser.NO = 11;
TaskDSLParser.TAGS = 12;
TaskDSLParser.PENDING = 13;
TaskDSLParser.COMPLETED = 14;
TaskDSLParser.PRIORITY = 15;
TaskDSLParser.TAG = 16;
TaskDSLParser.DATE = 17;
TaskDSLParser.DURATION = 18;
TaskDSLParser.INTEGER = 19;
TaskDSLParser.STRING = 20;
TaskDSLParser.IDENTIFIER = 21;
TaskDSLParser.WS = 22;

TaskDSLParser.RULE_program = 0;
TaskDSLParser.RULE_command = 1;
TaskDSLParser.RULE_addTask = 2;
TaskDSLParser.RULE_listTasks = 3;
TaskDSLParser.RULE_showTask = 4;
TaskDSLParser.RULE_editTask = 5;
TaskDSLParser.RULE_completeTask = 6;
TaskDSLParser.RULE_reopenTask = 7;
TaskDSLParser.RULE_removeTask = 8;
TaskDSLParser.RULE_filterTasks = 9;
TaskDSLParser.RULE_addModifier = 10;
TaskDSLParser.RULE_editModifier = 11;
TaskDSLParser.RULE_deadline = 12;
TaskDSLParser.RULE_filterCondition = 13;

class ProgramContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = TaskDSLParser.RULE_program;
    }

	command() {
	    return this.getTypedRuleContext(CommandContext,0);
	};

	EOF() {
	    return this.getToken(TaskDSLParser.EOF, 0);
	};

	accept(visitor) {
	    if ( visitor instanceof TaskDSLVisitor ) {
	        return visitor.visitProgram(this);
	    } else {
	        return visitor.visitChildren(this);
	    }
	}


}



class CommandContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = TaskDSLParser.RULE_command;
    }

	addTask() {
	    return this.getTypedRuleContext(AddTaskContext,0);
	};

	listTasks() {
	    return this.getTypedRuleContext(ListTasksContext,0);
	};

	showTask() {
	    return this.getTypedRuleContext(ShowTaskContext,0);
	};

	editTask() {
	    return this.getTypedRuleContext(EditTaskContext,0);
	};

	completeTask() {
	    return this.getTypedRuleContext(CompleteTaskContext,0);
	};

	reopenTask() {
	    return this.getTypedRuleContext(ReopenTaskContext,0);
	};

	removeTask() {
	    return this.getTypedRuleContext(RemoveTaskContext,0);
	};

	filterTasks() {
	    return this.getTypedRuleContext(FilterTasksContext,0);
	};

	accept(visitor) {
	    if ( visitor instanceof TaskDSLVisitor ) {
	        return visitor.visitCommand(this);
	    } else {
	        return visitor.visitChildren(this);
	    }
	}


}



class AddTaskContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = TaskDSLParser.RULE_addTask;
    }

	ADD() {
	    return this.getToken(TaskDSLParser.ADD, 0);
	};

	STRING() {
	    return this.getToken(TaskDSLParser.STRING, 0);
	};

	addModifier = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(AddModifierContext);
	    } else {
	        return this.getTypedRuleContext(AddModifierContext,i);
	    }
	};

	accept(visitor) {
	    if ( visitor instanceof TaskDSLVisitor ) {
	        return visitor.visitAddTask(this);
	    } else {
	        return visitor.visitChildren(this);
	    }
	}


}



class ListTasksContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = TaskDSLParser.RULE_listTasks;
    }

	LIST() {
	    return this.getToken(TaskDSLParser.LIST, 0);
	};

	accept(visitor) {
	    if ( visitor instanceof TaskDSLVisitor ) {
	        return visitor.visitListTasks(this);
	    } else {
	        return visitor.visitChildren(this);
	    }
	}


}



class ShowTaskContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = TaskDSLParser.RULE_showTask;
    }

	SHOW() {
	    return this.getToken(TaskDSLParser.SHOW, 0);
	};

	INTEGER() {
	    return this.getToken(TaskDSLParser.INTEGER, 0);
	};

	accept(visitor) {
	    if ( visitor instanceof TaskDSLVisitor ) {
	        return visitor.visitShowTask(this);
	    } else {
	        return visitor.visitChildren(this);
	    }
	}


}



class EditTaskContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = TaskDSLParser.RULE_editTask;
    }

	EDIT() {
	    return this.getToken(TaskDSLParser.EDIT, 0);
	};

	INTEGER() {
	    return this.getToken(TaskDSLParser.INTEGER, 0);
	};

	editModifier = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(EditModifierContext);
	    } else {
	        return this.getTypedRuleContext(EditModifierContext,i);
	    }
	};

	accept(visitor) {
	    if ( visitor instanceof TaskDSLVisitor ) {
	        return visitor.visitEditTask(this);
	    } else {
	        return visitor.visitChildren(this);
	    }
	}


}



class CompleteTaskContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = TaskDSLParser.RULE_completeTask;
    }

	DONE() {
	    return this.getToken(TaskDSLParser.DONE, 0);
	};

	INTEGER() {
	    return this.getToken(TaskDSLParser.INTEGER, 0);
	};

	accept(visitor) {
	    if ( visitor instanceof TaskDSLVisitor ) {
	        return visitor.visitCompleteTask(this);
	    } else {
	        return visitor.visitChildren(this);
	    }
	}


}



class ReopenTaskContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = TaskDSLParser.RULE_reopenTask;
    }

	REOPEN() {
	    return this.getToken(TaskDSLParser.REOPEN, 0);
	};

	INTEGER() {
	    return this.getToken(TaskDSLParser.INTEGER, 0);
	};

	accept(visitor) {
	    if ( visitor instanceof TaskDSLVisitor ) {
	        return visitor.visitReopenTask(this);
	    } else {
	        return visitor.visitChildren(this);
	    }
	}


}



class RemoveTaskContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = TaskDSLParser.RULE_removeTask;
    }

	REMOVE() {
	    return this.getToken(TaskDSLParser.REMOVE, 0);
	};

	INTEGER() {
	    return this.getToken(TaskDSLParser.INTEGER, 0);
	};

	accept(visitor) {
	    if ( visitor instanceof TaskDSLVisitor ) {
	        return visitor.visitRemoveTask(this);
	    } else {
	        return visitor.visitChildren(this);
	    }
	}


}



class FilterTasksContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = TaskDSLParser.RULE_filterTasks;
    }

	FILTER() {
	    return this.getToken(TaskDSLParser.FILTER, 0);
	};

	filterCondition = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(FilterConditionContext);
	    } else {
	        return this.getTypedRuleContext(FilterConditionContext,i);
	    }
	};

	accept(visitor) {
	    if ( visitor instanceof TaskDSLVisitor ) {
	        return visitor.visitFilterTasks(this);
	    } else {
	        return visitor.visitChildren(this);
	    }
	}


}



class AddModifierContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = TaskDSLParser.RULE_addModifier;
    }

	PRIORITY() {
	    return this.getToken(TaskDSLParser.PRIORITY, 0);
	};

	deadline() {
	    return this.getTypedRuleContext(DeadlineContext,0);
	};

	TAG() {
	    return this.getToken(TaskDSLParser.TAG, 0);
	};

	accept(visitor) {
	    if ( visitor instanceof TaskDSLVisitor ) {
	        return visitor.visitAddModifier(this);
	    } else {
	        return visitor.visitChildren(this);
	    }
	}


}



class EditModifierContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = TaskDSLParser.RULE_editModifier;
    }

	STRING() {
	    return this.getToken(TaskDSLParser.STRING, 0);
	};

	addModifier() {
	    return this.getTypedRuleContext(AddModifierContext,0);
	};

	NO() {
	    return this.getToken(TaskDSLParser.NO, 0);
	};

	DUE() {
	    return this.getToken(TaskDSLParser.DUE, 0);
	};

	TAGS() {
	    return this.getToken(TaskDSLParser.TAGS, 0);
	};

	accept(visitor) {
	    if ( visitor instanceof TaskDSLVisitor ) {
	        return visitor.visitEditModifier(this);
	    } else {
	        return visitor.visitChildren(this);
	    }
	}


}



class DeadlineContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = TaskDSLParser.RULE_deadline;
    }

	IN() {
	    return this.getToken(TaskDSLParser.IN, 0);
	};

	DURATION() {
	    return this.getToken(TaskDSLParser.DURATION, 0);
	};

	DUE() {
	    return this.getToken(TaskDSLParser.DUE, 0);
	};

	DATE() {
	    return this.getToken(TaskDSLParser.DATE, 0);
	};

	accept(visitor) {
	    if ( visitor instanceof TaskDSLVisitor ) {
	        return visitor.visitDeadline(this);
	    } else {
	        return visitor.visitChildren(this);
	    }
	}


}



class FilterConditionContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = TaskDSLParser.RULE_filterCondition;
    }

	PENDING() {
	    return this.getToken(TaskDSLParser.PENDING, 0);
	};

	COMPLETED() {
	    return this.getToken(TaskDSLParser.COMPLETED, 0);
	};

	PRIORITY() {
	    return this.getToken(TaskDSLParser.PRIORITY, 0);
	};

	accept(visitor) {
	    if ( visitor instanceof TaskDSLVisitor ) {
	        return visitor.visitFilterCondition(this);
	    } else {
	        return visitor.visitChildren(this);
	    }
	}


}




TaskDSLParser.ProgramContext = ProgramContext; 
TaskDSLParser.CommandContext = CommandContext; 
TaskDSLParser.AddTaskContext = AddTaskContext; 
TaskDSLParser.ListTasksContext = ListTasksContext; 
TaskDSLParser.ShowTaskContext = ShowTaskContext; 
TaskDSLParser.EditTaskContext = EditTaskContext; 
TaskDSLParser.CompleteTaskContext = CompleteTaskContext; 
TaskDSLParser.ReopenTaskContext = ReopenTaskContext; 
TaskDSLParser.RemoveTaskContext = RemoveTaskContext; 
TaskDSLParser.FilterTasksContext = FilterTasksContext; 
TaskDSLParser.AddModifierContext = AddModifierContext; 
TaskDSLParser.EditModifierContext = EditModifierContext; 
TaskDSLParser.DeadlineContext = DeadlineContext; 
TaskDSLParser.FilterConditionContext = FilterConditionContext; 
